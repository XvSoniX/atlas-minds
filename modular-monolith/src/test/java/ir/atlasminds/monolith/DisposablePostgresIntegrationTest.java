package ir.atlasminds.monolith;

import java.sql.DriverManager;
import java.util.List;
import java.util.Map;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import javax.sql.DataSource;
import jakarta.persistence.EntityManagerFactory;
import ir.atlasminds.monolith.modules.auth.persistence.entity.RoleEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleRepository;
import ir.atlasminds.monolith.modules.user.persistence.entity.User;
import ir.atlasminds.monolith.modules.user.persistence.repository.UserRepository;
import ir.atlasminds.monolith.modules.consulting.domain.enums.OrganizationStatus;
import ir.atlasminds.monolith.modules.consulting.domain.enums.OrganizationType;
import ir.atlasminds.monolith.modules.consulting.persistence.entity.Organization;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.OrganizationRepository;
import ir.atlasminds.monolith.modules.admin.application.service.AuditLogService;
import ir.atlasminds.monolith.modules.admin.domain.AuditAction;
import ir.atlasminds.monolith.modules.admin.domain.AuditTargetType;
import liquibase.Contexts;
import liquibase.LabelExpression;
import liquibase.Liquibase;
import liquibase.database.DatabaseFactory;
import liquibase.database.jvm.JdbcConnection;
import liquibase.resource.ClassLoaderResourceAccessor;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.orm.jpa.EntityManagerFactoryUtils;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@EnabledIfEnvironmentVariable(named = "PHASE7_POSTGRES_TEST", matches = "true")
class DisposablePostgresIntegrationTest {
    private static final String PREFIX = "jdbc:postgresql://127.0.0.1:65439/";
    private static final String USER = "zango_phase7";
    private static final String PASSWORD = "phase7-isolated-test-only";
    @Autowired private Map<String, DataSource> sources;
    @Autowired private Map<String, PlatformTransactionManager> managers;
    @Autowired private Map<String, EntityManagerFactory> factories;
    @Autowired private RoleRepository roles;
    @Autowired private UserRepository users;
    @Autowired private OrganizationRepository organizations;
    @Autowired private AuditLogService auditLogs;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) throws Exception {
        String[] modules = {"auth", "user", "admin", "consulting"};
        for (String module : modules) {
            String url = PREFIX + module + "_phase7_test";
            String changelog = (module.equals("auth") ? "" : module + "-") + "db/changelog/db.changelog-master.yaml";
            try (var connection = DriverManager.getConnection(url, USER, PASSWORD)) {
                try (var statement = connection.createStatement();
                     var result = statement.executeQuery("select current_setting('cluster_name')")) {
                    if (!result.next() || !"zango_phase7_5qIlKaHH".equals(result.getString(1))) {
                        throw new IllegalStateException("Refusing to migrate a non-disposable PostgreSQL cluster");
                    }
                }
                var database = DatabaseFactory.getInstance().findCorrectDatabaseImplementation(new JdbcConnection(connection));
                try (var resources = new ClassLoaderResourceAccessor();
                     var liquibase = new Liquibase(changelog, resources, database)) {
                    liquibase.update(new Contexts(), new LabelExpression());
                }
            }
            String key = module.equals("auth") ? "spring.datasource" : "app.datasource." + module;
            registry.add(key + ".url", () -> url);
            registry.add(key + ".username", () -> USER);
            registry.add(key + ".password", () -> PASSWORD);
        }
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
        registry.add("spring.liquibase.enabled", () -> "false");
        registry.add("management.health.mail.enabled", () -> "false");
        registry.add("atlasminds.auth.jwt.private-key-path", () -> IsolatedAuthTest.TEST_KEY_PATH.toString());
    }

    @Test
    void fourDataSourcesConnectToDistinctDatabasesAndRunTheirChangelogs() {
        for (String module : List.of("auth", "user", "admin", "consulting")) {
            JdbcTemplate jdbc = new JdbcTemplate(sources.get(module + "DataSource"));
            assertEquals(module + "_phase7_test", jdbc.queryForObject("select current_database()", String.class));
            assertTrue(jdbc.queryForObject("select count(*) from databasechangelog", Integer.class) > 0);
        }
    }

    @Test
    void consultingSchemaContainsPostgresUuidJsonbAndIndexes() {
        JdbcTemplate jdbc = new JdbcTemplate(sources.get("consultingDataSource"));
        assertEquals("uuid", jdbc.queryForObject("select data_type from information_schema.columns "
                + "where table_schema = 'public' and table_name = 'clinical_reports' and column_name = 'id'", String.class));
        assertEquals("jsonb", jdbc.queryForObject("select data_type from information_schema.columns "
                + "where table_schema = 'public' and table_name = 'clinical_reports' and column_name = 'deterministic_payload_json'", String.class));
        assertTrue(jdbc.queryForObject("select count(*) from pg_indexes where schemaname = 'public' and tablename = 'clinical_reports'", Integer.class) > 0);
        assertTrue(jdbc.queryForObject("select count(*) from information_schema.table_constraints where table_schema = 'public' "
                + "and table_name = 'clinical_reports' and constraint_type = 'PRIMARY KEY'", Integer.class) > 0);
    }

    @Test
    void repositoryWritesRollBackInEachIndependentDatabase() {
        rollback("auth", "roles", () -> roles.saveAndFlush(RoleEntity.create("ROLE_TEST_" + UUID.randomUUID(), "test", Instant.now())));
        rollback("user", "users", () -> users.saveAndFlush(new User(UUID.randomUUID(), "Test", "User", LocalDate.now().minusYears(12))));
        rollback("admin", "admin_audit_logs", () -> auditLogs.recordAttempt(UUID.randomUUID(), AuditAction.ROLE_DELETED,
                AuditTargetType.ROLE, UUID.randomUUID(), "test", null, UUID.randomUUID()));
        rollback("consulting", "organizations", () -> organizations.saveAndFlush(
                new Organization("test", OrganizationType.CLINIC, OrganizationStatus.ACTIVE, 1)));
    }

    private void rollback(String module, String table, Runnable write) {
        JdbcTemplate jdbc = new JdbcTemplate(sources.get(module + "DataSource"));
        int before = jdbc.queryForObject("select count(*) from " + table, Integer.class);
        new TransactionTemplate(managers.get(module + "TransactionManager")).executeWithoutResult(status -> {
            write.run();
            EntityManagerFactoryUtils.getTransactionalEntityManager(factories.get(module + "EntityManagerFactory")).flush();
            assertEquals(before + 1, jdbc.queryForObject("select count(*) from " + table, Integer.class));
            status.setRollbackOnly();
        });
        assertEquals(before, jdbc.queryForObject("select count(*) from " + table, Integer.class));
    }
}
