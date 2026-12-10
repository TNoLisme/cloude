import org.flywaydb.core.Flyway;

class ValidateMigration {
    public static void main(String[] args) {
        var result = Flyway.configure()
                .dataSource("jdbc:postgresql://127.0.0.1:15532/digital_banking", "banking_migrator",
                        System.getenv("DB_MIGRATION_PASSWORD"))
                .schemas("banking").defaultSchema("banking").outOfOrder(false)
                .locations("filesystem:" + args[0]).load().validateWithResult();
        System.out.printf("VP01_VALIDATION {\"valid\":%s,\"migrationsValidated\":%d}%n",
                result.validationSuccessful, result.validateCount);
        if (!result.validationSuccessful || result.validateCount != 26) System.exit(1);
    }
}
