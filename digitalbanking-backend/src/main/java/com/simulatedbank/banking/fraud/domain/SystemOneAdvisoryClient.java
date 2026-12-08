package com.simulatedbank.banking.fraud.domain;

import com.simulatedbank.banking.fraud.api.PreTransferAdvisory.ClassifierStatus;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.OptionalDouble;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Flow;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * Runtime adapter for the SystemOne native classifier ({@code POST <baseUrl>/systemone}).
 *
 * <p>Only server-derived numeric features leave the process: amount, currency, history count,
 * median amount and recipient counts. No name, account number, customer/account id, OTP, token,
 * password, description or raw history is sent, and nothing derived from them is logged.
 *
 * <p>The call is bounded by {@code min(configured timeout, remaining advisory budget)} so it can
 * never outlive the caller's deadline. Every failure (timeout, non-200, oversized body, malformed
 * score, no time left) returns {@link OptionalDouble#empty()} so the caller treats the classifier as
 * unavailable rather than safe.
 *
 * <p>Models are tried in order until one answers. The list is ordered by measured behaviour on fixed
 * synthetic fixtures: the first entry separates a high-amount transfer to a new recipient from an
 * ordinary one, and the later entries only exist so a provider outage does not remove the signal.
 */
public final class SystemOneAdvisoryClient implements AdvisoryClassifier {
    private static final int MAX_RESPONSE_BYTES = 8192;
    /** Below this a round trip cannot finish, so the budget is spent on the remaining models. */
    private static final Duration MINIMUM_ATTEMPT = Duration.ofMillis(60);
    /**
     * Time held back for each model that has not been tried yet. The primary model needs most of the
     * budget to answer at all (measured provider latency is 0.5-2 s), so an equal split would leave
     * every attempt too short to succeed; fallbacks only need enough for a fast rejection.
     */
    private static final Duration FALLBACK_RESERVE = Duration.ofMillis(200);

    /**
     * States the comparison explicitly. A vaguer question made the hosted model rank a small
     * transfer to a new recipient as riskier than a large one; naming the ratio and the absolute
     * amount removed that inversion on the same fixtures. The model still only returns a score; the
     * decision stays with {@link PreTransferAdvisoryService}.
     */
    static final String QUESTION = "Assess whether this planned internal bank transfer warrants a scam warning. "
            + "Consider the amount relative to the sender baseline and recipient account age. "
            + "The selected_case and scenario_facts describe deterministic rule evidence; null means unknown. "
            + "pair_* fields describe prior transfers from this sender to this recipient. "
            + "incoming_* fields describe transfers into the sender's source account from distinct counterparties. "
            + "customer_*_10m fields describe the sender's activity across all recipients. "
            + "destination_is_same_customer means both accounts belong to the same customer, not merely the same bank. "
            + "Rule findings are deterministic context, not independent evidence or confirmed fraud. "
            + "purpose_category is declared by the sender and may be false or coerced. "
            + "TRANSFER_OWN is a claim; only destination_is_same_customer verifies ownership. "
            + "A new account or many senders can be legitimate. Consider the signals together. "
            + "Return the noul probability that an additional double-check warning is warranted.";

    private final ObjectMapper mapper;
    private final URI endpoint;
    private final String apiKey;
    private final List<String> models;
    private final Duration timeout;
    private final HttpClient client;

    public SystemOneAdvisoryClient(ObjectMapper mapper, URI baseUrl, String apiKey, String model, Duration timeout) {
        this(mapper, baseUrl, apiKey, List.of(model), timeout);
    }

    public SystemOneAdvisoryClient(ObjectMapper mapper, URI baseUrl, String apiKey, List<String> models,
                                   Duration timeout) {
        this.mapper = Objects.requireNonNull(mapper);
        this.apiKey = Objects.requireNonNull(apiKey);
        this.timeout = Objects.requireNonNull(timeout);
        Objects.requireNonNull(baseUrl);
        Objects.requireNonNull(models);
        var unique = new LinkedHashSet<String>();
        for (String candidate : models) {
            String trimmed = candidate == null ? "" : candidate.trim();
            if (trimmed.isBlank() || trimmed.length() > 128) {
                throw new IllegalArgumentException("Invalid SystemOne advisory configuration");
            }
            unique.add(trimmed);
        }
        this.models = List.copyOf(unique);
        if (baseUrl.getHost() == null || baseUrl.getUserInfo() != null || baseUrl.getQuery() != null
                || !("https".equalsIgnoreCase(baseUrl.getScheme())
                || ("http".equalsIgnoreCase(baseUrl.getScheme())
                && ("127.0.0.1".equals(baseUrl.getHost()) || "localhost".equals(baseUrl.getHost()))))
                || apiKey.isBlank() || models.isEmpty()
                || timeout.isZero() || timeout.isNegative() || timeout.compareTo(Duration.ofSeconds(10)) > 0) {
            throw new IllegalArgumentException("Invalid SystemOne advisory configuration");
        }
        String base = baseUrl.toString();
        this.endpoint = URI.create((base.endsWith("/") ? base.substring(0, base.length() - 1) : base) + "/systemone");
        this.client = HttpClient.newBuilder().connectTimeout(timeout)
                .followRedirects(HttpClient.Redirect.NEVER).build();
    }

    /**
     * {@inheritDoc}
     *
     * <p>No baseline (null median) means there is nothing honest to classify, and a budget shorter
     * than {@link #MINIMUM_ATTEMPT} cannot produce an answer, so both skip the network entirely.
     */
    @Override
    public OptionalDouble score(PreTransferAdvisoryService.Features features, Duration remaining) {
        return score(features, null, remaining);
    }

    public static final String PROMPT_VERSION = "internal-advisory-v4";
    public static final String FEATURE_VERSION = "internal-advisory-v3";
    public static final String SCENARIO_FACTS_VERSION = "scenario-facts-v2";

    @Override
    public OptionalDouble score(PreTransferAdvisoryService.Features features, PreTransferRuleScorer.Result rule,
                                Duration remaining) {
        return scoreWithOutcome(features, rule, remaining).score();
    }

    @Override
    public ClassifierOutcome scoreWithOutcome(PreTransferAdvisoryService.Features features,
                                              PreTransferRuleScorer.Result rule, Duration remaining) {
        return scoreWithOutcome(features, rule, null, remaining);
    }

    @Override
    public ClassifierOutcome scoreWithOutcome(PreTransferAdvisoryService.Features features,
                                              PreTransferRuleScorer.Result rule, ScenarioContext scenario,
                                              Duration remaining) {
        Objects.requireNonNull(features);
        if (remaining == null || features.medianAmount() == null) {
            return new ClassifierOutcome(ClassifierStatus.SKIPPED, OptionalDouble.empty(),
                    models.get(0), PROMPT_VERSION, null);
        }
        Duration budget = remaining.compareTo(timeout) < 0 ? remaining : timeout;
        if (budget.compareTo(MINIMUM_ATTEMPT) < 0) {
            return new ClassifierOutcome(ClassifierStatus.SKIPPED, OptionalDouble.empty(),
                    models.get(0), PROMPT_VERSION, null);
        }
        long deadline = System.nanoTime() + budget.toNanos();
        ClassifierOutcome lastOutcome = new ClassifierOutcome(ClassifierStatus.TIMEOUT, OptionalDouble.empty(),
                models.get(0), PROMPT_VERSION, null);
        for (int index = 0; index < models.size(); index++) {
            String model = models.get(index);
            long left = deadline - System.nanoTime();
            if (left <= 0) return lastOutcome;
            int untried = models.size() - 1 - index;
            long reserved = Math.min(FALLBACK_RESERVE.toNanos() * untried, left / 2);
            Duration share = Duration.ofNanos(Math.max(0, left - reserved));
            if (share.compareTo(MINIMUM_ATTEMPT) < 0) return lastOutcome;
            long attemptDeadline = System.nanoTime() + share.toNanos();
            try {
                lastOutcome = sendWithOutcome(bodyFor(features, rule, scenario, model), attemptDeadline, model);
            } catch (IOException | IllegalArgumentException failure) {
                return new ClassifierOutcome(ClassifierStatus.HTTP_ERROR, OptionalDouble.empty(),
                        model, PROMPT_VERSION, null);
            }
            if (lastOutcome.status() == ClassifierStatus.SUCCESS) return lastOutcome;
        }
        return lastOutcome;
    }

    /** Fixed schema; nothing identifying and no free-text field is included. */
    private String bodyFor(PreTransferAdvisoryService.Features features, PreTransferRuleScorer.Result rule,
                           ScenarioContext scenario, String model) throws IOException {
        var context = features.context();
        var state = new java.util.LinkedHashMap<String, Object>();
        state.put("data_origin", "MINIMIZED_TRANSFER_FEATURES");
        state.put("feature_version", FEATURE_VERSION);
        state.put("prompt_version", PROMPT_VERSION);
        state.put("currency", "VND");
        state.put("amount", features.amount());
        state.put("purpose_category", features.purposeCategory());
        state.put("history_count", features.historyCount());
        state.put("history_median_amount", features.medianAmount());
        state.put("recipient_is_new", features.recipientTransferCount() == 0);
        state.put("prior_recipient_transfers", features.recipientTransferCount());
        state.put("destination_is_same_customer", context.sameCustomer());
        state.put("destination_account_age_days", context.destinationAgeDays());
        state.put("transfers_to_recipient_24h", context.transfersToRecipient24h());
        state.put("amount_to_recipient_24h", context.amountToRecipient24h());
        state.put("recipient_incoming_count_24h", context.incomingCount24h());
        state.put("recipient_distinct_senders_24h", context.distinctSenders24h());
        state.put("recipient_incoming_amount_24h", context.incomingAmount24h());
        state.put("customer_transfer_count_10m", context.customerCount10m());
        state.put("customer_transfer_amount_10m", context.customerAmount10m());
        state.put("customer_distinct_recipients_10m", context.distinctRecipients10m());
        state.put("historical_max_transfer_count_10m", context.historicalMaxCount10m());
        if (rule != null) {
            state.put("rule_status", rule.status().name());
            state.put("rule_reasons", rule.reasons().stream().map(Enum::name).toList());
        }
        if (scenario != null) {
            state.put("rule_policy_version", scenario.policyVersion());
            state.put("selected_case", scenario.caseCode());
            state.put("scenario_facts_version", SCENARIO_FACTS_VERSION);
            var facts = new java.util.LinkedHashMap<String, Object>();
            facts.put("pair_complete", scenario.pairComplete());
            facts.put("incoming_complete", scenario.incomingComplete());
            facts.put("pair_recent_count", scenario.pairRecentCount());
            facts.put("pair_recent_sum", scenario.pairRecentSum());
            facts.put("pair_latest_age_seconds", scenario.pairLatestAgeSeconds());
            facts.put("pair_latest_amount", scenario.pairLatestAmount());
            facts.put("pair_baseline_count", scenario.pairBaselineCount());
            facts.put("pair_baseline_days", scenario.pairBaselineDays());
            facts.put("pair_baseline_median", scenario.pairBaselineMedian());
            facts.put("pair_baseline_median_gap_seconds", scenario.pairBaselineMedianGapSeconds());
            facts.put("pair_burst_prior_count", scenario.pairBurstPriorCount());
            facts.put("pair_burst_prior_sum", scenario.pairBurstPriorSum());
            facts.put("incoming_matching_count", scenario.incomingMatchingCount());
            facts.put("incoming_distinct_counterparty", scenario.incomingDistinctCounterparty());
            facts.put("incoming_sender_same_customer", scenario.incomingSenderSameCustomer());
            state.put("scenario_facts", facts);
        }
        return mapper.writeValueAsString(Map.of("model", model, "state", state,
                "questions", Map.of("suspicious_transfer", Map.of("type", "noul", "instructions", QUESTION))));
    }

    private ClassifierOutcome sendWithOutcome(String body, long deadline, String model) {
        try {
            long left = deadline - System.nanoTime();
            if (left <= 0) return new ClassifierOutcome(ClassifierStatus.TIMEOUT, OptionalDouble.empty(),
                    model, PROMPT_VERSION, null);
            Duration budget = Duration.ofNanos(left);
            HttpRequest request = HttpRequest.newBuilder(endpoint).timeout(budget)
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + apiKey)
                    .header("x-api-key", apiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8)).build();
            var future = client.sendAsync(request, info -> boundedBody());
            HttpResponse<byte[]> response;
            try {
                response = future.get(Math.max(0, deadline - System.nanoTime()), TimeUnit.NANOSECONDS);
            } catch (TimeoutException timeoutEx) {
                future.cancel(true);
                return new ClassifierOutcome(ClassifierStatus.TIMEOUT, OptionalDouble.empty(),
                        model, PROMPT_VERSION, null);
            } catch (InterruptedException interrupted) {
                future.cancel(true);
                throw interrupted;
            }
            if (response.statusCode() != 200) {
                return new ClassifierOutcome(ClassifierStatus.HTTP_ERROR, OptionalDouble.empty(),
                        model, PROMPT_VERSION, response.statusCode());
            }
            try {
                double parsed = SystemOneSyntheticContract.parse(mapper,
                        new String(response.body(), StandardCharsets.UTF_8));
                return new ClassifierOutcome(ClassifierStatus.SUCCESS, OptionalDouble.of(parsed),
                        model, PROMPT_VERSION, 200);
            } catch (IllegalArgumentException invalidBody) {
                return new ClassifierOutcome(ClassifierStatus.INVALID_RESPONSE, OptionalDouble.empty(),
                        model, PROMPT_VERSION, 200);
            }
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return new ClassifierOutcome(ClassifierStatus.TIMEOUT, OptionalDouble.empty(),
                    model, PROMPT_VERSION, null);
        } catch (ExecutionException execution) {
            if (execution.getCause() instanceof java.net.http.HttpTimeoutException) {
                return new ClassifierOutcome(ClassifierStatus.TIMEOUT, OptionalDouble.empty(),
                        model, PROMPT_VERSION, null);
            }
            if (execution.getCause() instanceof IOException io && "Response too large".equals(io.getMessage())) {
                return new ClassifierOutcome(ClassifierStatus.INVALID_RESPONSE, OptionalDouble.empty(),
                        model, PROMPT_VERSION, null);
            }
            return new ClassifierOutcome(ClassifierStatus.HTTP_ERROR, OptionalDouble.empty(),
                    model, PROMPT_VERSION, null);
        }
    }

    /** Stops reading once the body exceeds the cap so a hostile endpoint cannot exhaust memory. */
    private static HttpResponse.BodySubscriber<byte[]> boundedBody() {
        var delegate = HttpResponse.BodySubscribers.ofByteArray();
        return new HttpResponse.BodySubscriber<>() {
            private Flow.Subscription subscription;
            private int received;

            @Override public java.util.concurrent.CompletionStage<byte[]> getBody() { return delegate.getBody(); }
            @Override public void onSubscribe(Flow.Subscription value) {
                subscription = value;
                delegate.onSubscribe(value);
            }
            @Override public void onNext(java.util.List<java.nio.ByteBuffer> chunks) {
                for (var chunk : chunks) {
                    if (chunk.remaining() > MAX_RESPONSE_BYTES - received) {
                        subscription.cancel();
                        delegate.onError(new IOException("Response too large"));
                        return;
                    }
                    received += chunk.remaining();
                }
                delegate.onNext(chunks);
            }
            @Override public void onError(Throwable error) { delegate.onError(error); }
            @Override public void onComplete() { delegate.onComplete(); }
        };
    }

    /** Redacted: never exposes the key, and only names the models that may be called. */
    @Override
    public String toString() {
        return "SystemOneAdvisoryClient[models=" + models + ", apiKey=redacted]";
    }
}
