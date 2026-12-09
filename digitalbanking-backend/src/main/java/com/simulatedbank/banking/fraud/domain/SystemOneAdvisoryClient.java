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
            + "Legacy recipient_incoming_*_24h fields include same-owner transfers and are kept for compatibility; "
            + "prefer recipient_activity for recipient-level analysis. "
            + "recipient_activity summarizes the target recipient account only (W0 = last 24h, baseline = up to 30 prior 24h windows excluding W0). "
            + "In recipient_activity, external_* excludes verified same-owner transfers, while same_owner_* counts them separately. "
            + "Many senders or high transaction counts can be legitimate business or personal activity. "
            + "Compare current activity against the recipient account's own baseline rather than a single fixed norm across recipients. "
            + "A young account, INSUFFICIENT_HISTORY, UNAVAILABLE, or null median/ratio means unknown, not fraud. "
            + "Incoming and outgoing totals are aggregates and do not prove the same funds were forwarded. "
            + "Do not treat any recipient_activity field as conclusive proof of fraud. "
            + "destination_is_same_customer means both accounts belong to the same customer, not merely the same bank. "
            + "Rule findings are deterministic context, not independent evidence or confirmed fraud. "
            + "purpose_category is declared by the sender and may be false or coerced. "
            + "TRANSFER_OWN is a claim; only destination_is_same_customer verifies ownership. "
            + "Consider all signals together and return the noul probability that an additional double-check warning is warranted.";

    private final ObjectMapper mapper;
    private final URI endpoint;
    private final String apiKey;
    private final List<String> models;
    private final Duration timeout;
    private final HttpClient client;
    private java.util.function.Consumer<AttemptDiagnostic> diagnostics;

    record AttemptDiagnostic(String model, long budgetMs, long setupMs, long httpMs, long totalMs,
                             Integer httpStatus, String contentType, Integer responseBytes,
                             ClassifierStatus outcome, String stage, String exceptionClass, String schema) { }

    /** Package-private observer for synthetic contract tests; no production logger or response field. */
    void observeAttempts(java.util.function.Consumer<AttemptDiagnostic> observer) {
        diagnostics = Objects.requireNonNull(observer);
    }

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

    public static final String PROMPT_VERSION = com.simulatedbank.banking.fraud.api.PreTransferAdvisory.PROVIDER_PROMPT_VERSION;
    public static final String FEATURE_VERSION = com.simulatedbank.banking.fraud.api.PreTransferAdvisory.PROVIDER_FEATURE_VERSION;
    public static final String SCENARIO_FACTS_VERSION = com.simulatedbank.banking.fraud.api.PreTransferAdvisory.SCENARIO_FACTS_VERSION;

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
            long attemptStarted = System.nanoTime();
            long attemptDeadline = deadline - reserved;
            var observation = new AttemptObservation(model, share.toMillis(), attemptStarted);
            try {
                String body = bodyFor(features, rule, scenario, model);
                observation.setupMs = elapsedMillis(attemptStarted);
                lastOutcome = sendWithOutcome(body, attemptDeadline, model, observation);
            } catch (IOException | IllegalArgumentException failure) {
                observation.stage = "serialization";
                observation.setupMs = elapsedMillis(attemptStarted);
                observation.exceptionClass = failure.getClass().getSimpleName();
                lastOutcome = new ClassifierOutcome(ClassifierStatus.HTTP_ERROR, OptionalDouble.empty(),
                        model, PROMPT_VERSION, null);
                publish(observation, lastOutcome);
                return lastOutcome;
            }
            publish(observation, lastOutcome);
            if (lastOutcome.status() == ClassifierStatus.SUCCESS
                    || Integer.valueOf(401).equals(lastOutcome.httpStatus())
                    || Integer.valueOf(403).equals(lastOutcome.httpStatus())
                    || Integer.valueOf(429).equals(lastOutcome.httpStatus())) return lastOutcome;
        }
        return lastOutcome;
    }

    private void publish(AttemptObservation observation, ClassifierOutcome outcome) {
        if (diagnostics == null) return;
        try {
            diagnostics.accept(observation.result(outcome));
        } catch (RuntimeException ignored) {
            // Diagnostic observers cannot change the classifier outcome.
        }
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
        var ra = context.recipientActivity() != null
                ? context.recipientActivity()
                : com.simulatedbank.banking.fraud.api.PreTransferAdvisory.RecipientActivity.unavailable();
        var recipientActivityMap = new java.util.LinkedHashMap<String, Object>();
        recipientActivityMap.put("version", ra.activityVersion());
        recipientActivityMap.put("current_window_complete", ra.currentWindowComplete());
        recipientActivityMap.put("baseline_status", ra.baselineStatus().name());
        recipientActivityMap.put("baseline_available_windows", ra.baselineAvailableWindows());
        recipientActivityMap.put("external_incoming_count_24h", ra.externalIncomingCount24h());
        recipientActivityMap.put("external_incoming_amount_24h", ra.externalIncomingAmount24h());
        recipientActivityMap.put("external_distinct_senders_24h", ra.externalDistinctSenders24h());
        recipientActivityMap.put("external_outgoing_count_24h", ra.externalOutgoingCount24h());
        recipientActivityMap.put("external_outgoing_amount_24h", ra.externalOutgoingAmount24h());
        recipientActivityMap.put("external_distinct_recipients_24h", ra.externalDistinctRecipients24h());
        recipientActivityMap.put("same_owner_incoming_count_24h", ra.sameOwnerIncomingCount24h());
        recipientActivityMap.put("same_owner_outgoing_count_24h", ra.sameOwnerOutgoingCount24h());
        recipientActivityMap.put("baseline_incoming_active_windows", ra.baselineIncomingActiveWindows());
        recipientActivityMap.put("baseline_outgoing_active_windows", ra.baselineOutgoingActiveWindows());
        recipientActivityMap.put("baseline_incoming_count_median", ra.baselineIncomingCountMedian());
        recipientActivityMap.put("baseline_incoming_amount_median", ra.baselineIncomingAmountMedian());
        recipientActivityMap.put("baseline_outgoing_count_median", ra.baselineOutgoingCountMedian());
        recipientActivityMap.put("baseline_outgoing_amount_median", ra.baselineOutgoingAmountMedian());
        recipientActivityMap.put("incoming_count_ratio", ra.incomingCountRatio());
        recipientActivityMap.put("incoming_amount_ratio", ra.incomingAmountRatio());
        recipientActivityMap.put("outgoing_count_ratio", ra.outgoingCountRatio());
        recipientActivityMap.put("outgoing_amount_ratio", ra.outgoingAmountRatio());
        state.put("recipient_activity", recipientActivityMap);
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

    private static long elapsedMillis(long start) {
        return Duration.ofNanos(System.nanoTime() - start).toMillis();
    }

    private static final class AttemptObservation {
        final String model;
        final long budgetMs;
        final long start;
        long setupMs;
        long httpStart;
        long httpMs;
        volatile Integer status;
        volatile String contentType;
        volatile Integer bytes;
        volatile String stage = "config";
        String exceptionClass;
        String schema;
        AttemptObservation(String model, long budgetMs, long start) {
            this.model = model; this.budgetMs = budgetMs; this.start = start;
        }
        AttemptDiagnostic result(ClassifierOutcome outcome) {
            return new AttemptDiagnostic(model, budgetMs, setupMs, httpMs, elapsedMillis(start),
                    status, contentType, bytes, outcome.status(), stage, exceptionClass, schema);
        }
    }

    private ClassifierOutcome sendWithOutcome(String body, long deadline, String model, AttemptObservation observation) {
        try {
            long left = deadline - System.nanoTime();
            if (left <= 0) {
                observation.stage = "serialization";
                return new ClassifierOutcome(ClassifierStatus.TIMEOUT, OptionalDouble.empty(),
                        model, PROMPT_VERSION, null);
            }
            Duration budget = Duration.ofNanos(left);
            HttpRequest request = HttpRequest.newBuilder(endpoint).timeout(budget)
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + apiKey)
                    .header("x-api-key", apiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8)).build();
            observation.setupMs = elapsedMillis(observation.start);
            observation.httpStart = System.nanoTime();
            observation.stage = "waiting_headers";
            var future = client.sendAsync(request, info -> {
                observation.status = info.statusCode();
                String contentType = info.headers().firstValue("Content-Type").orElse("").toLowerCase(java.util.Locale.ROOT);
                observation.contentType = contentType.startsWith("application/json") ? "application/json"
                        : contentType.startsWith("text/html") ? "text/html"
                        : contentType.startsWith("text/plain") ? "text/plain" : "other/unknown";
                observation.stage = "reading_body";
                return boundedBody(observation);
            });
            HttpResponse<byte[]> response;
            try {
                response = future.get(Math.max(0, deadline - System.nanoTime()), TimeUnit.NANOSECONDS);
            } catch (TimeoutException timeoutEx) {
                future.cancel(true);
                observation.exceptionClass = timeoutEx.getClass().getSimpleName();
                return new ClassifierOutcome(ClassifierStatus.TIMEOUT, OptionalDouble.empty(),
                        model, PROMPT_VERSION, observation.status);
            } catch (InterruptedException interrupted) {
                future.cancel(true);
                throw interrupted;
            }
            observation.httpMs = elapsedMillis(observation.httpStart);
            observation.bytes = response.body().length;
            if (response.statusCode() != 200) {
                observation.stage = "http_status";
                if (diagnostics != null) {
                    observation.schema = SystemOneSyntheticContract.schemaSummary(mapper,
                            new String(response.body(), StandardCharsets.UTF_8));
                }
                return new ClassifierOutcome(ClassifierStatus.HTTP_ERROR, OptionalDouble.empty(),
                        model, PROMPT_VERSION, response.statusCode());
            }
            try {
                observation.stage = "parsing_json";
                if (diagnostics != null) {
                    observation.schema = SystemOneSyntheticContract.schemaSummary(mapper,
                            new String(response.body(), StandardCharsets.UTF_8));
                }
                double parsed = SystemOneSyntheticContract.parse(mapper,
                        new String(response.body(), StandardCharsets.UTF_8));
                observation.stage = "complete";
                return new ClassifierOutcome(ClassifierStatus.SUCCESS, OptionalDouble.of(parsed),
                        model, PROMPT_VERSION, 200);
            } catch (IllegalArgumentException invalidBody) {
                observation.exceptionClass = invalidBody.getClass().getSimpleName();
                observation.stage = invalidBody instanceof SystemOneSyntheticContract.ContractFailure failure
                        ? failure.stage() : "parsing_json";
                return new ClassifierOutcome(ClassifierStatus.INVALID_RESPONSE, OptionalDouble.empty(),
                        model, PROMPT_VERSION, 200);
            }
        } catch (InterruptedException interrupted) {
            observation.exceptionClass = "InterruptedException";
            Thread.currentThread().interrupt();
            return new ClassifierOutcome(ClassifierStatus.TIMEOUT, OptionalDouble.empty(),
                    model, PROMPT_VERSION, observation.status);
        } catch (ExecutionException execution) {
            observation.exceptionClass = execution.getCause() == null ? "ExecutionException" : execution.getCause().getClass().getSimpleName();
            if (execution.getCause() instanceof java.net.http.HttpConnectTimeoutException) observation.stage = "connect";
            if (execution.getCause() instanceof java.net.http.HttpTimeoutException) {
                return new ClassifierOutcome(ClassifierStatus.TIMEOUT, OptionalDouble.empty(),
                        model, PROMPT_VERSION, observation.status);
            }
            if (execution.getCause() instanceof IOException io && "Response too large".equals(io.getMessage())) {
                return new ClassifierOutcome(ClassifierStatus.INVALID_RESPONSE, OptionalDouble.empty(),
                        model, PROMPT_VERSION, observation.status);
            }
            return new ClassifierOutcome(ClassifierStatus.HTTP_ERROR, OptionalDouble.empty(),
                    model, PROMPT_VERSION, observation.status);
        } finally {
            if (observation.httpStart != 0 && observation.httpMs == 0) observation.httpMs = elapsedMillis(observation.httpStart);
        }
    }

    /** Stops reading once the body exceeds the cap so a hostile endpoint cannot exhaust memory. */
    private static HttpResponse.BodySubscriber<byte[]> boundedBody(AttemptObservation observation) {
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
                    observation.bytes = received + chunk.remaining();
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
