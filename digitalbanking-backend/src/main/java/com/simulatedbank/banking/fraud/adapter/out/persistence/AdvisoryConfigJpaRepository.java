package com.simulatedbank.banking.fraud.adapter.out.persistence;

import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface AdvisoryConfigJpaRepository
        extends JpaRepository<AdvisoryConfigEntity, AdvisoryConfigEntity.Key> {

    /**
     * Active versions of one code, newest first. A partial unique index keeps at most one
     * open-ended enabled row, so taking the first element is unambiguous; ordering newest-first
     * still makes an accidental duplicate deterministic instead of dependent on scan order.
     *
     * <p>Two independent flags, on purpose: {@code effective_to} supersedes a version and keeps its
     * history readable, while {@code enabled=false} is a kill switch for the whole code. Retirement
     * must therefore close the interval, not flip {@code enabled}, or the past value is lost.
     */
    @Query("""
            SELECT a FROM AdvisoryConfigEntity a
            WHERE a.configCode = :code AND a.enabled = true
              AND a.effectiveFrom <= :at
              AND (a.effectiveTo IS NULL OR a.effectiveTo > :at)
            ORDER BY a.version DESC
            """)
    List<AdvisoryConfigEntity> findActive(@Param("code") String code, @Param("at") Instant at);
}
