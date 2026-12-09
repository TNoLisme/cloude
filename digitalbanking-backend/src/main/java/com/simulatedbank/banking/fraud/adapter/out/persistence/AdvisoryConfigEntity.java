package com.simulatedbank.banking.fraud.adapter.out.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

/** Read-only mapping of {@code banking.advisory_config} (V27). Writes go through migration only. */
@Entity
@Table(name = "advisory_config", schema = "banking")
@IdClass(AdvisoryConfigEntity.Key.class)
public class AdvisoryConfigEntity {

    @Id
    @Column(name = "config_code", nullable = false, length = 32)
    private String configCode;

    @Id
    @Column(name = "version", nullable = false)
    private int version;

    @Column(name = "score_threshold", nullable = false, precision = 4, scale = 3)
    private BigDecimal scoreThreshold;

    @Column(name = "red_score_threshold", precision = 4, scale = 3)
    private BigDecimal redScoreThreshold;

    @Column(name = "enabled", nullable = false)
    private boolean enabled;

    @Column(name = "effective_from", nullable = false)
    private Instant effectiveFrom;

    @Column(name = "effective_to")
    private Instant effectiveTo;

    protected AdvisoryConfigEntity() { }

    public String getConfigCode() { return configCode; }
    public int getVersion() { return version; }
    public BigDecimal getScoreThreshold() { return scoreThreshold; }
    public BigDecimal getRedScoreThreshold() { return redScoreThreshold; }
    public boolean isEnabled() { return enabled; }
    public Instant getEffectiveFrom() { return effectiveFrom; }
    public Instant getEffectiveTo() { return effectiveTo; }

    /** Mirror of {@code banking.fraud_rule_config}'s composite key so versioning stays explicit. */
    public static final class Key implements Serializable {
        private String configCode;
        private int version;

        public Key() { }

        public Key(String configCode, int version) {
            this.configCode = configCode;
            this.version = version;
        }

        @Override public boolean equals(Object other) {
            if (this == other) return true;
            if (!(other instanceof Key key)) return false;
            return version == key.version && Objects.equals(configCode, key.configCode);
        }

        @Override public int hashCode() { return Objects.hash(configCode, version); }
    }
}
