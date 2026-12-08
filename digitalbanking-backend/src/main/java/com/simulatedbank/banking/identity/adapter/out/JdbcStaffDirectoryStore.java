package com.simulatedbank.banking.identity.adapter.out;

import com.simulatedbank.banking.identity.application.StaffDirectoryService;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Arrays;
import java.util.List;

@Repository
@ConditionalOnProperty(name = "app.identity.enabled", havingValue = "true", matchIfMissing = true)
public class JdbcStaffDirectoryStore implements StaffDirectoryService.Store {
    private final JdbcTemplate jdbc;

    public JdbcStaffDirectoryStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<StaffDirectoryService.Entry> find(long actor, long after, int limit) {
        return jdbc.query(
                """
SELECT u.user_id,u.role_assignment_version,
  ARRAY(SELECT r.role_code FROM banking.user_role ur JOIN banking.role r USING(role_id)
        WHERE ur.user_id=u.user_id AND r.status='ACTIVE' ORDER BY r.role_code) AS roles,
  ARRAY(SELECT privilege_code FROM banking.user_privilege p WHERE p.user_id=u.user_id
        AND p.status='ACTIVE' AND p.privilege_code='CHECKER' ORDER BY privilege_code) AS privileges
FROM banking.app_user u
WHERE u.user_type='STAFF' AND u.status='ACTIVE' AND u.user_id<>? AND u.user_id>?
  AND NOT EXISTS(SELECT FROM banking.user_role ur JOIN banking.role r USING(role_id)
                 WHERE ur.user_id=u.user_id AND r.role_code='CUSTOMER')
ORDER BY u.user_id LIMIT ?
""",
                (rs, n) ->
                        new StaffDirectoryService.Entry(
                                Long.toString(rs.getLong("user_id")),
                                Arrays.asList((String[]) rs.getArray("roles").getArray()),
                                Arrays.asList((String[]) rs.getArray("privileges").getArray()),
                                rs.getLong("role_assignment_version")),
                actor,
                after,
                limit);
    }
}
