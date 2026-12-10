package com.simulatedbank.banking.account.adapter.out;

import com.simulatedbank.banking.account.api.AccountStatusCommand.Approved;
import com.simulatedbank.banking.account.application.AccountStatusService;
import com.simulatedbank.banking.common.error.*;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
@ConditionalOnProperty(name = "app.account.enabled", havingValue = "true", matchIfMissing = true)
public class JdbcAccountStatusStore implements AccountStatusService.Store {
    private final JdbcTemplate jdbc;

    public JdbcAccountStatusStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<AccountStatusService.Row> read(long id, boolean lock) {
        if (lock) AccountMoneyLockWait.applyDocumentedDefaultIfUnset(jdbc);
        return jdbc
                .query(
                        "SELECT account_id,status,status_version,available_balance,ledger_balance"
                                + " FROM banking.account WHERE account_id=?"
                                + (lock ? " FOR UPDATE" : ""),
                        (rs, n) ->
                                new AccountStatusService.Row(
                                        rs.getLong(1),
                                        rs.getString(2),
                                        rs.getLong(3),
                                        rs.getBigDecimal(4),
                                        rs.getBigDecimal(5)),
                        id)
                .stream()
                .findFirst();
    }

    public void validateApproval(Approved c) {
        // Declared cross-module read-only canonical projection. Admin already owns/locks this row.
        AccountMoneyLockWait.applyDocumentedDefaultIfUnset(jdbc);
        var matches =
                jdbc.queryForList(
                        """
SELECT approval_id FROM banking.approval_request WHERE approval_id=? AND maker_id=?
  AND request_type='ACCOUNT_STATUS_CHANGE' AND target_type='ACCOUNT' AND target_id=? AND status='PENDING'
  AND payload->>'accountId'=? AND payload->>'previousStatus'=? AND payload->>'status'=?
  AND payload->>'reasonCode'=? AND payload->>'expectedVersion'=? FOR UPDATE
""",
                        Long.class,
                        c.approvalId(),
                        c.makerId(),
                        Long.toString(c.accountId()),
                        Long.toString(c.accountId()),
                        c.previousStatus(),
                        c.status(),
                        c.reasonCode(),
                        Long.toString(c.expectedVersion()));
        if (matches.size() != 1) throw new BankingBusinessException(ErrorCode.ROLE_CONFLICT);
    }

    public void update(AccountStatusService.Row row, String status) {
        if (jdbc.update(
                        "UPDATE banking.account SET"
                            + " status=?,status_version=status_version+1,updated_at=clock_timestamp(),closed_at=CASE"
                            + " WHEN ?='CLOSED' THEN clock_timestamp() ELSE NULL END WHERE"
                            + " account_id=? AND status_version=? AND status=?",
                        status,
                        status,
                        row.accountId(),
                        row.version(),
                        row.status())
                != 1) throw new BankingBusinessException(ErrorCode.ROLE_CONFLICT);
    }
}
