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
        int port = runtime.path("ports").path("postgres").asInt();
        if (port != 15534 || !runtime.path("project").asText().matches("banking-qa-vp03-[0-9a-f]{8}")) {
            throw new IllegalArgumentException("Expected the disposable D5 stack");
        }
        var secrets = mapper.readTree(state.resolve("config.json").toFile()).path("secrets");
        var datasource = new DriverManagerDataSource(
                "jdbc:postgresql://127.0.0.1:" + port + "/digital_banking?options=-c%20default_transaction_read_only%3Don",
                "banking_app", secrets.required("DB_APP_PASSWORD").asText());
        var jdbc = new JdbcTemplate(datasource);
        var result = new AuditChainJdbcVerifier(jdbc).verify();
        long count = jdbc.queryForObject("select count(*) from banking.audit_log", Long.class);
        System.out.println(mapper.writeValueAsString(java.util.Map.of(
                "status", result.status().name(), "auditRows", count)));
        if (result.status() != AuditChainVerifier.Status.PASS) {
            System.exit(1);
        }
    }
}
