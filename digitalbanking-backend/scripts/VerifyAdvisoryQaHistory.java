import com.simulatedbank.banking.audit.adapter.out.AuditChainJdbcVerifier;
import com.simulatedbank.banking.audit.verification.AuditChainVerifier;
import java.sql.DriverManager;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

/** Read-only integrity probe for the explicitly named synthetic QA database. */
class VerifyAdvisoryQaHistory {
    public static void main(String[] args) throws Exception {
        String password = System.getenv("ADVISORY_QA_VERIFY_PASSWORD");
        if (password == null || password.isBlank()) throw new IllegalStateException("QA credential required");
        try (var connection = DriverManager.getConnection(
                "jdbc:postgresql://127.0.0.1:15434/advisory_scenarios_qa_20261207",
                "banking_app", password)) {
            connection.setReadOnly(true);
            connection.setTransactionIsolation(java.sql.Connection.TRANSACTION_REPEATABLE_READ);
            connection.setAutoCommit(false);
            var jdbc = new JdbcTemplate(new SingleConnectionDataSource(connection, true));
            jdbc.setQueryTimeout(10);
            var chain = new AuditChainJdbcVerifier(jdbc).verify();
            if (chain.status() != AuditChainVerifier.Status.PASS) {
                throw new IllegalStateException("Audit chain verification: " + chain.status() + "/" + chain.reason());
            }
            int transfers = jdbc.queryForObject("SELECT count(*) FROM banking.transfer WHERE reference_no LIKE 'TXNQAHIST%'", Integer.class);
            int ledger = jdbc.queryForObject("SELECT count(*) FROM banking.ledger_entry l JOIN banking.transfer t USING (transfer_id) WHERE t.reference_no LIKE 'TXNQAHIST%'", Integer.class);
            int audits = jdbc.queryForObject("SELECT count(*) FROM banking.audit_log WHERE entity_id LIKE 'TXNQAHIST%' AND action = 'TRANSFER_COMPLETED'", Integer.class);
            int unbalanced = jdbc.queryForObject("""
                    SELECT count(*) FROM (
                        SELECT t.transfer_id FROM banking.transfer t
                        LEFT JOIN banking.ledger_entry l USING (transfer_id)
                        WHERE t.reference_no LIKE 'TXNQAHIST%'
                        GROUP BY t.transfer_id
                        HAVING count(l.entry_id) <> 2 OR sum(CASE WHEN l.entry_type = 'DEBIT' THEN -l.amount ELSE l.amount END) <> 0
                    ) invalid
                    """, Integer.class);
            if (transfers != 9 || ledger != 18 || audits != 9 || unbalanced != 0) {
                throw new IllegalStateException("Historical fixture counts or ledger balance mismatch");
            }
            System.out.printf("database=advisory_scenarios_qa_20261207 auditChain=PASS transfers=%d ledgerLegs=%d fixtureAudits=%d unbalanced=%d%n", transfers, ledger, audits, unbalanced);
            var windows = jdbc.queryForMap("""
                    SELECT (SELECT min(occurred_at) FROM banking.audit_log WHERE entity_id LIKE 'TXNQAHIST%') AS seeded_at,
                        (SELECT completed_at + interval '30 minutes' FROM banking.transfer WHERE reference_no = 'TXNQAHIST0007') AS c3_until,
                        (SELECT completed_at + interval '12 hours' FROM banking.transfer WHERE reference_no = 'TXNQAHIST0009') AS c4_until
                    """);
            System.out.println("Original seeded snapshot windows (later API transfers can change the matching case): " + windows);
            int allUnbalanced = jdbc.queryForObject("""
                    SELECT count(*) FROM (
                        SELECT t.transfer_id FROM banking.transfer t
                        LEFT JOIN banking.ledger_entry l USING (transfer_id)
                        WHERE t.status = 'COMPLETED' GROUP BY t.transfer_id
                        HAVING count(l.entry_id) <> 2 OR sum(CASE WHEN l.entry_type = 'DEBIT' THEN -l.amount ELSE l.amount END) <> 0
                    ) invalid
                    """, Integer.class);
            int staleBalances = jdbc.queryForObject("""
                    SELECT count(*) FROM banking.account a JOIN (
                        SELECT DISTINCT ON (account_id) account_id, balance_after
                        FROM banking.ledger_entry ORDER BY account_id, entry_id DESC
                    ) l USING (account_id) WHERE a.ledger_balance <> l.balance_after
                    """, Integer.class);
            if (allUnbalanced != 0 || staleBalances != 0) throw new IllegalStateException("QA ledger/account invariant mismatch");
            System.out.printf("allCompletedUnbalanced=%d accountLedgerMismatches=%d%n", allUnbalanced, staleBalances);
            connection.rollback();
        }
    }
}
