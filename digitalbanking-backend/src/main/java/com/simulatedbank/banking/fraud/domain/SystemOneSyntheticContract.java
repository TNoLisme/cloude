package com.simulatedbank.banking.fraud.domain;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.util.Map;
import java.util.Objects;

/** Builds data-minimized features and parses SystemOne's binary-classification score. */
public final class SystemOneSyntheticContract {
    private static final String QUESTION = "Does this planned transfer show signs of fraud or unusual behavior "
            + "compared with the sender's recent transfer history? Answer YES only when the supplied facts "
            + "indicate suspicious or materially unusual behavior.";

    private SystemOneSyntheticContract() { }

    public enum Scenario { NEW_RECIPIENT_HIGH_AMOUNT, FAMILIAR_RECIPIENT_USUAL_AMOUNT }

    public static String request(ObjectMapper mapper, String model, Scenario scenario) throws JsonProcessingException {
        Objects.requireNonNull(scenario, "scenario");
        Objects.requireNonNull(mapper, "mapper");
        if (model == null || model.isBlank() || model.length() > 128) throw new IllegalArgumentException("Invalid model");
        boolean unusual = scenario == Scenario.NEW_RECIPIENT_HIGH_AMOUNT;
        String state = mapper.writeValueAsString(Map.of("data_origin", "SYNTHETIC_FIXED_FIXTURE", "currency", "VND",
                "amount", unusual ? 8000000 : 200000, "history_count", 20, "history_median_amount", 250000,
                "recipient_is_new", unusual, "prior_recipient_transfers", unusual ? 0 : 4));
        return mapper.writeValueAsString(Map.of("model", model, "state", state,
                "questions", Map.of("suspicious_transfer", Map.of("type", "noul", "instructions", QUESTION))));
    }

    public static String request(ObjectMapper mapper, String model, TransferFeatures features)
            throws JsonProcessingException {
        Objects.requireNonNull(mapper, "mapper");
        Objects.requireNonNull(features, "features");
        if (model == null || model.isBlank() || model.length() > 128) {
            throw new IllegalArgumentException("Invalid model");
        }
        String state = mapper.writeValueAsString(Map.of(
                "data_origin", "MINIMIZED_TRANSFER_FEATURES",
                "currency", features.currency(),
                "amount", features.amount(),
                "hour_bucket", features.hourBucket(),
                "history_count", features.historyCount(),
                "history_median_amount", features.medianAmount(),
                "recipient_is_new", features.recipientIsNew(),
                "prior_recipient_transfers", features.priorRecipientTransfers()));
        return mapper.writeValueAsString(Map.of("model", model, "state", state,
                "questions", Map.of("suspicious_transfer", Map.of("type", "noul", "instructions", QUESTION))));
    }

    static final class ContractFailure extends IllegalArgumentException {
        private final String stage;
        ContractFailure(String stage) { super("Invalid SystemOne response"); this.stage = stage; }
        String stage() { return stage; }
    }

    /** Fixed field names and node types only; no provider values or arbitrary field names. */
    static String schemaSummary(ObjectMapper mapper, String response) {
        try {
            JsonNode root = mapper.readTree(response);
            if (root == null) return "root=null";
            JsonNode direct = root.path("answers");
            JsonNode nested = root.path("result").path("answers");
            JsonNode answer = (direct.isMissingNode() ? nested : direct).path("suspicious_transfer");
            return "root=" + root.getNodeType() + ",answers=" + direct.getNodeType()
                    + ",result.answers=" + nested.getNodeType() + ",suspicious_transfer=" + answer.getNodeType()
                    + ",type=" + answer.path("type").getNodeType() + ",noul=" + answer.path("noul").getNodeType();
        } catch (JsonProcessingException e) {
            return "invalid_json";
        }
    }

    public static double parse(ObjectMapper mapper, String response) {
        try {
            JsonNode root = mapper.readTree(response);
            if (root == null || root.isMissingNode()) throw new ContractFailure("parsing_json");
            JsonNode answers = root.path("answers");
            if (answers.isMissingNode()) answers = root.path("result").path("answers");
            JsonNode answer = answers.path("suspicious_transfer");
            if (!answer.isObject()) throw new ContractFailure("locating_answer");
            JsonNode score = answer.path("noul");
            if (!"noul".equals(answer.path("type").asText()) || !score.isNumber()) {
                throw new ContractFailure("validating_score");
            }
            double value = score.doubleValue();
            if (!Double.isFinite(value) || value < 0 || value > 1) {
                throw new ContractFailure("validating_score");
            }
            return value;
        } catch (JsonProcessingException ex) {
            throw new ContractFailure("parsing_json");
        }
    }

    public record TransferFeatures(BigDecimal amount, String currency, int hourBucket, int historyCount,
                                   BigDecimal medianAmount, boolean recipientIsNew, int priorRecipientTransfers) {
        public TransferFeatures {
            if (amount == null || amount.signum() <= 0 || !"VND".equals(currency)
                    || hourBucket < 0 || hourBucket > 23 || historyCount < 0
                    || (medianAmount != null && medianAmount.signum() <= 0)
                    || priorRecipientTransfers < 0 || priorRecipientTransfers > historyCount
                    || recipientIsNew != (priorRecipientTransfers == 0)) {
                throw new IllegalArgumentException("Invalid minimized transfer features");
            }
        }
    }
}
