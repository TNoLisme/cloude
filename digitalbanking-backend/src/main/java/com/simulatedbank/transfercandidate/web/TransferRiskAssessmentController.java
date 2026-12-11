package com.simulatedbank.transfercandidate.web;

import com.fasterxml.jackson.core.JsonFactory;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.StreamReadFeature;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.common.error.BankingBusinessException;
import com.simulatedbank.banking.common.error.ErrorCode;
import com.simulatedbank.banking.fraud.api.PreTransferAdvisory;
import com.simulatedbank.banking.transfer.application.TransferActor;
import com.simulatedbank.banking.transfer.application.TransferRequestHash.Destination;
import com.simulatedbank.banking.transfer.application.TransferRequestHash.DestinationType;
import java.math.BigDecimal;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.Iterator;
import java.util.List;
import java.util.Set;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Candidate advisory HTTP boundary. Registered only when {@code app.transfer.advisory.enabled}=true;
 * the default is off, so the running transfer flow is unchanged unless it is explicitly enabled.
 *
 * <p>Reads history and answers an advisory; it never creates an idempotency record, transfer row,
 * ledger entry, OTP challenge or audit money event. The client cannot send customer identity,
 * features or scores: only the current draft (source, destination, amount, currency) is accepted,
 * and every feature is derived server-side. {@code POST /transfers} does not consult this answer,
 * so an unavailable advisory cannot block a transfer.
 */
@RestController
@RequestMapping("/api/v1/transfer-risk-assessment")
public class TransferRiskAssessmentController {
    private static final ObjectMapper JSON = new ObjectMapper(JsonFactory.builder()
            .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION).build())
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    private static final Set<String> FIELDS =
            Set.of("sourceAccountId", "destination", "amount", "currency", "includeClassifier", "purposeCategory", "draftId");
    private static final String ID = "[1-9][0-9]{0,18}";
    private static final String MONEY = "(0|[1-9][0-9]{0,16})\\.[0-9]{2}";
    private static final String DRAFT_ID = "[A-Za-z0-9._:-]{1,64}";

    private final TransferRiskAssessment assessment;
    private final int maxBodyBytes;
    private boolean scenarioEnabled;
    private PreTransferAdvisory.ScenarioConfig scenarioConfig;

    public void setScenarioEnabled(boolean enabled) { this.scenarioEnabled = enabled; }
    public void setScenarioConfig(PreTransferAdvisory.ScenarioConfig config) {
        this.scenarioConfig = java.util.Objects.requireNonNull(config);
    }

    public TransferRiskAssessmentController(TransferRiskAssessment assessment, int maxBodyBytes) {
        this.assessment = assessment;
        this.maxBodyBytes = maxBodyBytes;
        if (maxBodyBytes <= 0) throw new IllegalArgumentException("Invalid request size configuration");
    }

    @PostMapping
    public Object assess(Principal principal, @RequestBody byte[] body,
            @org.springframework.web.bind.annotation.RequestHeader(value = "X-Advisory-Capability", required = false) String capability) {
        var actor = TransferController.actor(principal);
        return assess(actor, body, capability);
    }

    Object assess(TransferActor actor, byte[] body, String capability) {
        if ("scenarios-v4".equals(capability)) return assessProviderLedScenario(actor, body);
        if ("scenarios-v3".equals(capability)) return assessCombinedScenario(actor, body, true);
        if ("scenarios-v2".equals(capability)) return assessCombinedScenario(actor, body, false);
        if (!"scenarios-v1".equals(capability)) return assess(actor, body);
        Draft draft = parse(body);
        if (actor.customerId() == null || !actor.hasAuthority("ROLE_CUSTOMER") || !actor.hasAuthority("TRANSFER_CREATE")) {
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        }
        if (!scenarioEnabled || scenarioConfig == null) return new ScenarioResponse("UNAVAILABLE", List.of(), actor.correlationId(), null, null);
        try {
            if (draft.includeClassifier()) {
                assessment.assess(actor, draft.sourceAccountId(), draft.destination(), draft.amount(),
                        true, draft.purposeCategory(), draft.draftId());
                return new ScenarioResponse("UNAVAILABLE", List.of(), actor.correlationId(), null, null);
            }
            var result = assessment.assessScenario(actor, draft.sourceAccountId(), draft.destination(), draft.amount(),
                    draft.purposeCategory(), draft.draftId(), scenarioConfig);
            var decision = result.decision();
            return new ScenarioResponse(result.status(), List.of(), actor.correlationId(),
                    decision == null ? null : decision.scenario().name(),
                    decision == null || decision.question() == null ? null : decision.question().name());
        } catch (org.springframework.dao.DataAccessException | IllegalStateException unavailable) {
            return new ScenarioResponse("UNAVAILABLE", List.of(), actor.correlationId(), null, null);
        }
    }

    private CombinedScenarioResponse assessCombinedScenario(TransferActor actor, byte[] body, boolean includeCustomerBurst) {
        Draft draft = parse(body);
        if (actor.customerId() == null || !actor.hasAuthority("ROLE_CUSTOMER") || !actor.hasAuthority("TRANSFER_CREATE")) {
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        }
        if (!scenarioEnabled || scenarioConfig == null) {
            return new CombinedScenarioResponse("UNAVAILABLE", List.of(), actor.correlationId(), null, null, false);
        }
        try {
            var result = assessment.assessScenario(actor, draft.sourceAccountId(), draft.destination(), draft.amount(),
                    draft.purposeCategory(), draft.draftId(), scenarioConfig, draft.includeClassifier(), includeCustomerBurst);
            var decision = result.decision();
            return new CombinedScenarioResponse(result.status(), result.reasons(), actor.correlationId(),
                    decision == null ? null : decision.scenario().name(),
                    decision == null || decision.question() == null ? null : decision.question().name(),
                    result.reviewRecommended());
        } catch (org.springframework.dao.DataAccessException | IllegalStateException unavailable) {
            return new CombinedScenarioResponse("UNAVAILABLE", List.of(), actor.correlationId(), null, null, false);
        }
    }

    private ScenarioV4Response assessProviderLedScenario(TransferActor actor, byte[] body) {
        Draft draft = parse(body);
        if (actor.customerId() == null || !actor.hasAuthority("ROLE_CUSTOMER") || !actor.hasAuthority("TRANSFER_CREATE")) {
            throw new BankingBusinessException(ErrorCode.AUTH_FORBIDDEN);
        }
        if (!scenarioEnabled || scenarioConfig == null) {
            return new ScenarioV4Response("UNAVAILABLE", "NONE", List.of(), actor.correlationId(), null, null);
        }
        try {
            var result = assessment.assessScenarioV4(actor, draft.sourceAccountId(), draft.destination(), draft.amount(),
                    draft.purposeCategory(), draft.draftId(), scenarioConfig, draft.includeClassifier());
            var decision = result.decision();
            return new ScenarioV4Response(result.status(), result.warningLevel().name(), result.reasons(),
                    actor.correlationId(),
                    decision == null ? null : decision.scenario().name(),
                    decision == null || decision.question() == null ? null : decision.question().name());
        } catch (org.springframework.dao.DataAccessException | IllegalStateException unavailable) {
            return new ScenarioV4Response("UNAVAILABLE", "NONE", List.of(), actor.correlationId(), null, null);
        }
    }

    /** Actor comes from the authenticated session only; the body never carries identity. */
    AssessmentResponse assess(TransferActor actor, byte[] body) {
        Draft draft = parse(body);
        var result = assessment.assess(actor, draft.sourceAccountId(), draft.destination(), draft.amount(),
                draft.includeClassifier(), draft.purposeCategory(), draft.draftId());
        return new AssessmentResponse(result.status().name(), reasonCodes(result), actor.correlationId());
    }

    /**
     * Advisory codes are allowlisted to this enum so a future rule cannot leak free text to the UI.
     * {@code NEW_RECIPIENT} is repeated as {@code INSUFFICIENT_HISTORY} context only when the rule
     * itself reported a short history; the two states stay distinct in {@code status}.
     */
    static List<String> reasonCodes(PreTransferAdvisory.Result result) {
        return result.reasons().stream().map(PreTransferAdvisory.Reason::name).toList();
    }

    private Draft parse(byte[] body) {
        if (body == null) throw new BankingBusinessException(ErrorCode.MALFORMED_REQUEST);
        if (body.length > maxBodyBytes) throw new BankingBusinessException(ErrorCode.REQUEST_TOO_LARGE);
        JsonNode root;
        try {
            String json = StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(body)).toString();
            root = JSON.readTree(json);
        } catch (JsonProcessingException | CharacterCodingException ex) {
            // Parser messages can echo raw request values.
            throw new BankingBusinessException(ErrorCode.MALFORMED_REQUEST);
        }
        if (root == null || !root.isObject()) throw invalid();
        Iterator<String> fields = root.fieldNames();
        while (fields.hasNext()) {
            if (!FIELDS.contains(fields.next())) throw invalid();
        }
        String source = id(root.get("sourceAccountId"));
        Destination destination = destination(root.get("destination"));
        String currency = root.has("currency") ? text(root.get("currency")) : "VND";
        if (!"VND".equals(currency)) throw invalid();
        BigDecimal amount = amount(root.get("amount"));
        if (destination.type() == DestinationType.ACCOUNT_ID && source.equals(destination.value())) throw invalid();
        if (root.has("includeClassifier") && !root.get("includeClassifier").isBoolean()) throw invalid();
        String purpose = root.has("purposeCategory") ? text(root.get("purposeCategory")) : "UNKNOWN";
        try {
            com.simulatedbank.banking.transfer.domain.TransferPurpose.valueOf(purpose);
        } catch (IllegalArgumentException invalidPurpose) {
            throw invalid();
        }
        String draftId = null;
        if (root.has("draftId") && !root.get("draftId").isNull()) {
            draftId = text(root.get("draftId"));
            if (!draftId.matches(DRAFT_ID)) throw invalid();
        }
        return new Draft(source, destination, amount,
                !root.has("includeClassifier") || root.get("includeClassifier").booleanValue(), purpose, draftId);
    }

    private static Destination destination(JsonNode node) {
        if (node == null || !node.isObject() || node.size() != 1) throw invalid();
        if (node.has("accountId")) return new Destination(DestinationType.ACCOUNT_ID, id(node.get("accountId")));
        if (node.has("accountNumber")) {
            String value = text(node.get("accountNumber"));
            if (!value.matches("[0-9]{6,20}")) throw invalid();
            return new Destination(DestinationType.ACCOUNT_NUMBER, value);
        }
        throw invalid();
    }

    private static String id(JsonNode node) {
        String value = text(node);
        if (!value.matches(ID)) throw invalid();
        return value;
    }

    private static BigDecimal amount(JsonNode node) {
        String value = text(node);
        if (!value.matches(MONEY)) throw invalid();
        BigDecimal parsed = new BigDecimal(value);
        if (parsed.signum() <= 0) throw invalid();
        return parsed;
    }

    private static String text(JsonNode node) {
        if (node == null || !node.isTextual()) throw invalid();
        return node.textValue();
    }

    private static BankingBusinessException invalid() {
        return new BankingBusinessException(ErrorCode.VALIDATION_ERROR);
    }

    /** Nothing here is money-authoritative: the transfer itself is re-validated by POST /transfers. */
    public record AssessmentResponse(String status, List<String> reasons, String correlationId) { }
    public record ScenarioResponse(String status, List<String> reasons, String correlationId,
                                   String caseCode, String questionCode) { }
    public record CombinedScenarioResponse(String status, List<String> reasons, String correlationId,
                                           String caseCode, String questionCode, boolean reviewRecommended) { }
    public record ScenarioV4Response(String status, String warningLevel, List<String> reasons, String correlationId,
                                     String caseCode, String questionCode) { }

    private record Draft(String sourceAccountId, Destination destination, BigDecimal amount,
                         boolean includeClassifier, String purposeCategory, String draftId) { }
}
