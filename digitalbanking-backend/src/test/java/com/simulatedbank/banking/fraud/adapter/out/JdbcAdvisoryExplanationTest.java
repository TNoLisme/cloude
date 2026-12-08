package com.simulatedbank.banking.fraud.adapter.out;

import static org.assertj.core.api.Assertions.assertThat;

import com.simulatedbank.banking.fraud.application.port.AdvisoryAssessmentQuery.Summary;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class JdbcAdvisoryExplanationTest {
    private static Summary summary(String rule, String classifier, Double score, String result) {
        return new Summary("1", "draft", "COMBINED", "1", "2", "masked", "3", "masked",
                "1000000.00", "VND", "UNKNOWN", true, result, rule, List.of(), classifier,
                score, List.of("RULE"), 1, Instant.EPOCH, "correlation", null);
    }

    @Test
    void scenarioScoreCannotCreateWarningWithoutRuleCase() {
        var result = JdbcAdvisoryAssessmentRepository.buildExplanation(
                summary("NO_WARNING", "SUCCESS", .9, "NO_WARNING"), .4, "scenarios-qa-v1", Map.of());
        assertThat(result.classifierTriggered()).isTrue();
        assertThat(result.finalDecisionBasis()).isEqualTo("SCENARIO_RULE_NO_CASE_SYSTEMONE_SCORE_ABOVE_THRESHOLD_NON_CONTRIBUTING");
    }

    @Test
    void scenarioWarningExplainsHighLowAndTimeout() {
        assertThat(JdbcAdvisoryAssessmentRepository.buildExplanation(
                summary("WARNING", "SUCCESS", .9, "WARNING"), .4, "scenarios-qa-v1", Map.of()).finalDecisionBasis())
                .isEqualTo("SCENARIO_RULE_WARNING_SYSTEMONE_CROSS_CHECKED");
        for (var input : List.of(summary("WARNING", "SUCCESS", .1, "WARNING"),
                summary("WARNING", "TIMEOUT", null, "WARNING"))) {
            assertThat(JdbcAdvisoryAssessmentRepository.buildExplanation(input, .4, "scenarios-qa-v1", Map.of())
                    .finalDecisionBasis()).isEqualTo("SCENARIO_RULE_WARNING_SYSTEMONE_NOT_TRIGGERED");
        }
    }

    @Test
    void baselineRetainsOrSemantics() {
        var result = JdbcAdvisoryAssessmentRepository.buildExplanation(
                summary("NO_WARNING", "SUCCESS", .9, "WARNING"), .4, "internal-advisory-v2", Map.of());
        assertThat(result.finalDecisionBasis()).isEqualTo("OR_SYSTEMONE_SCORE_EXCEEDED_THRESHOLD");
    }
}
