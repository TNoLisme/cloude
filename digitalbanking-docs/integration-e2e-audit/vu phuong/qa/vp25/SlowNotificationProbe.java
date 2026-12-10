import com.fasterxml.jackson.databind.ObjectMapper;
import com.simulatedbank.banking.notification.adapter.out.NotificationJdbcRepository;
import com.simulatedbank.banking.notification.application.NotificationOutboxMetrics;
import com.simulatedbank.banking.notification.application.NotificationOutboxWorker;
import com.simulatedbank.banking.notification.application.port.NotificationDeliveryPort;
import com.simulatedbank.banking.notification.domain.NotificationRetryPolicy;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.util.HashSet;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.support.TransactionTemplate;

/** Module probe: real worker + PostgreSQL repository; controlled healthy delivery port. */
class SlowNotificationProbe {
    public static void main(String[] args) throws Exception {
        var json = new ObjectMapper();
        var config = json.readTree(Path.of(args[0], "config.json").toFile());
        var source = new DriverManagerDataSource("jdbc:postgresql://postgres:5432/vp25_notification",
                "banking_app", config.required("DB_APP_PASSWORD").asText());
        var jdbc = new JdbcTemplate(source);
        var registry = new SimpleMeterRegistry();
        var delivered = new HashSet<Long>();
        var gatewayCalls = new java.util.concurrent.atomic.AtomicInteger();
        NotificationDeliveryPort gateway = item -> {
            gatewayCalls.incrementAndGet();
            try { Thread.sleep(4000); }
            catch (InterruptedException failure) { throw new IllegalStateException("probe interrupted"); }
            delivered.add(item.notificationId());
        };
        var worker = new NotificationOutboxWorker(new NotificationJdbcRepository(jdbc), gateway,
                new NotificationRetryPolicy(5, Duration.ofSeconds(2), Duration.ofSeconds(30)),
                new TransactionTemplate(new DataSourceTransactionManager(source)), Clock.systemUTC(),
                new NotificationOutboxMetrics(registry));
        var report = json.createObjectNode().put("status", "FAIL").put("rows", 50)
                .put("batchSize", 50).put("leaseSeconds", 30).put("maxAttempts", 5)
                .put("gatewayDelaySeconds", 4).put("gatewayErrors", 0)
                .put("scope", "real PostgreSQL and production worker/repository; healthy delivery port double");
        var rounds = report.putArray("rounds");
        for (int round = 1; round <= 6; round++) {
            int claimed = worker.processBatch(50);
            long sent = jdbc.queryForObject("SELECT count(*) FROM banking.notification WHERE status='SENT'", Long.class);
            long failed = jdbc.queryForObject("SELECT count(*) FROM banking.notification WHERE status='FAILED'", Long.class);
            rounds.addObject().put("round", round).put("claimed", claimed).put("sent", sent)
                    .put("failed", failed).put("distinctGatewayCalls", delivered.size());
        }
        var failed = jdbc.queryForList("SELECT notification_id FROM banking.notification WHERE status='FAILED' ORDER BY notification_id", Long.class);
        long sent = jdbc.queryForObject("SELECT count(*) FROM banking.notification WHERE status='SENT'", Long.class);
        long unfinished = jdbc.queryForObject("SELECT count(*) FROM banking.notification WHERE status NOT IN ('SENT','FAILED')", Long.class);
        report.put("gatewayCalls", gatewayCalls.get()).put("distinctGatewayCalls", delivered.size())
                .put("sent", sent).put("unfinished", unfinished).put("failed", failed.size());
        var unsent = report.putArray("failedWithoutGatewayCall");
        for (long id : failed) if (!delivered.contains(id)) unsent.add(id);
        boolean complete = delivered.size() == 50 && failed.isEmpty() && sent == 50 && unfinished == 0;
        report.put("status", complete ? "PASS" : "FAIL");
        System.out.println(json.writeValueAsString(report));
        if (!complete) System.exit(1);
    }
}
