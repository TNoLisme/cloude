package com.simulatedbank.banking.testsupport;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationInfo;
import org.flywaydb.core.api.MigrationState;
import org.flywaydb.core.api.MigrationVersion;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

/** Exact canonical resource/history checks, without freezing the latest chain at V25 or V26. */
public final class CanonicalMigrationAssertions {
    private static final Pattern FILENAME = Pattern.compile("V([0-9]+(?:[._][0-9]+)*)__.+\\.sql");
    private static final List<String> VERSIONS = resourceVersions();

    private CanonicalMigrationAssertions() {
    }

    public static List<String> versions() {
        return VERSIONS;
    }

    public static void assertCurrent(Flyway flyway) {
        assertThat(flyway.getConfiguration().getLocations()).extracting(location -> location.getDescriptor())
                .containsExactly("classpath:db/migration");
        var info = flyway.info();
        assertThat(Arrays.stream(info.applied()).filter(migration -> migration.getVersion() != null)
                .map(migration -> migration.getVersion().getVersion()).toList())
                .as("applied canonical migration versions").containsExactlyElementsOf(VERSIONS);
        assertThat(info.pending()).isEmpty();
        assertThat(info.all()).extracting(MigrationInfo::getState).containsOnly(MigrationState.SUCCESS);
        assertThat(info.current().getVersion().getVersion()).isEqualTo(VERSIONS.getLast());
        // History equality alone cannot detect a modified SQL file or checksum.
        flyway.validate();
    }

    private static List<String> resourceVersions() {
        try {
            var resources = new PathMatchingResourcePatternResolver()
                    .getResources("classpath*:db/migration/V*__*.sql");
            assertThat(resources).as("canonical migration resources").isNotEmpty();
            var versions = Arrays.stream(resources).map(resource -> {
                var match = FILENAME.matcher(resource.getFilename());
                assertThat(match.matches()).as("versioned resource %s", resource.getFilename()).isTrue();
                return MigrationVersion.fromVersion(match.group(1));
            }).sorted().toList();
            assertThat(versions).as("unique canonical migration versions").doesNotHaveDuplicates();
            return versions.stream().map(MigrationVersion::getVersion).toList();
        } catch (IOException failure) {
            throw new UncheckedIOException("Cannot resolve canonical migration resources", failure);
        }
    }
}
