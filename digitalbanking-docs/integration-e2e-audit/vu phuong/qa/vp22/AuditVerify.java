import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.audit.adapter.out.AuditChainJdbcVerifier;
import com.simulatedbank.banking.audit.verification.AuditChainVerifier;
import java.nio.file.Path;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

class AuditVerify {
    public static void main(String[] args) throws Exception {
        var mapper = new ObjectMapper();
        var state = Path.of(args[0]);
        var runtime = mapper.readTree(state.resolve("runtime.json").toFile());
        String project = runtime.path("project").asText();
        boolean privateNetwork = args.length >= 2;
        String host = privateNetwork ? args[1] : "127.0.0.1";
        int port = privateNetwork ? 5432 : runtime.path("ports").path("postgres").asInt();
        String database = args.length == 3 ? args[2] : "digital_banking";
        if (!database.equals("digital_banking") && !(privateNetwork && database.equals("vp24_tamper"))) {
            throw new IllegalArgumentException("Expected a disposable audit QA database");
        }
        if (privateNetwork ? !project.matches("banking-qa-vp24-[0-9a-f]{8}")
                || !(host.equals("postgres") || host.matches("172\\.(1[6-9]|2[0-9]|3[01])\\.\\d{1,3}\\.\\d{1,3}"))
                : port != 15534 || !project.matches("banking-qa-vp03-[0-9a-f]{8}")) {
            throw new IllegalArgumentException("Expected a disposable audit QA stack");
        }
        var secrets = mapper.readTree(state.resolve("config.json").toFile()).path("secrets");
        var datasource = new DriverManagerDataSource(
                "jdbc:postgresql://" + host + ":" + port + "/" + database + "?options=-c%20default_transaction_read_only%3Don",
                "banking_app", secrets.required("DB_APP_PASSWORD").asText());
        var jdbc = new JdbcTemplate(datasource);
        var result = new AuditChainJdbcVerifier(jdbc).verify();
        long count = jdbc.queryForObject("select count(*) from banking.audit_log", Long.class);
        var evidence = mapper.createObjectNode().put("status", result.status().name()).put("auditRows", count)
                .put("reason", result.reason());
        if (privateNetwork && result.status() == AuditChainVerifier.Status.PASS) {
            var sample = jdbc.queryForMap("""
                    SELECT canonical_payload::text payload, hash_version, prev_hash, record_hash
                    FROM banking.audit_log ORDER BY audit_id LIMIT 1
                    """);
            String payload = (String) sample.get("payload");
            String previous = (String) sample.get("prev_hash");
            String hash = (String) sample.get("record_hash");
            String modified = (hash.charAt(0) == '0' ? "1" : "0") + hash.substring(1);
            var altered = AuditChainVerifier.verifyRow(payload, ((Number) sample.get("hash_version")).intValue(),
                    previous, modified, previous, mapper.readTree(payload));
            if (altered.status() != AuditChainVerifier.Status.MISMATCH || !"RECORD_HASH".equals(altered.reason())) {
                throw new IllegalStateException("The verifier accepted the changed hash");
            }
            evidence.put("tamperedHash", altered.reason());
        }
        System.out.println(mapper.writeValueAsString(evidence));
        if (result.status() != AuditChainVerifier.Status.PASS) {
            System.exit(1);
        }
    }
}
