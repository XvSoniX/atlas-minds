package ir.atlasminds.monolith.platform.bootstrap;

import liquibase.Contexts;
import liquibase.LabelExpression;
import liquibase.Liquibase;
import liquibase.database.DatabaseFactory;
import liquibase.database.jvm.JdbcConnection;
import liquibase.resource.ClassLoaderResourceAccessor;

import java.sql.DriverManager;
import java.util.List;

public final class IsolatedSchemaBootstrap {
    private static final List<Module> MODULES = List.of(
            new Module("auth", "atlasminds_auth", "db/changelog/db.changelog-master.yaml"),
            new Module("user", "atlasminds_user", "user-db/changelog/db.changelog-master.yaml"),
            new Module("admin", "atlasminds_admin", "admin-db/changelog/db.changelog-master.yaml"),
            new Module("consulting", "atlasminds_consulting", "consulting-db/changelog/db.changelog-master.yaml")
    );

    private IsolatedSchemaBootstrap() {
    }

    public static void main(String[] args) throws Exception {
        String expectedCluster = System.getenv().getOrDefault("ATLASMINDS_DB_CLUSTER_NAME", "zango_phase9_isolated");
        Boolean fresh = null;
        for (Module module : MODULES) {
            try (var connection = connect(module);
                 var statement = connection.createStatement();
                 var result = statement.executeQuery("select current_setting('cluster_name'), current_database(), "
                         + "(select count(*) from information_schema.tables where table_schema = 'public'), "
                         + "to_regclass('public.databasechangelog') is not null")) {
                if (!result.next() || !expectedCluster.equals(result.getString(1))
                        || !module.database().equals(result.getString(2))) {
                    throw new IllegalStateException("Refusing a non-isolated database: " + module.database());
                }
                boolean moduleFresh = result.getLong(3) == 0;
                if (!moduleFresh && !result.getBoolean(4)) {
                    throw new IllegalStateException("Refusing a database without migration history: " + module.database());
                }
                if (fresh != null && fresh != moduleFresh) {
                    throw new IllegalStateException("Refusing partially initialized databases");
                }
                fresh = moduleFresh;
            }
        }
        for (Module module : MODULES) {
            try (var connection = connect(module);
                 var resources = new ClassLoaderResourceAccessor();
                 var liquibase = new Liquibase(module.changelog(), resources,
                         DatabaseFactory.getInstance().findCorrectDatabaseImplementation(new JdbcConnection(connection)))) {
                if (Boolean.TRUE.equals(fresh)) {
                    liquibase.update(new Contexts(), new LabelExpression());
                } else {
                    liquibase.validate();
                    try (var statement = connection.createStatement();
                         var result = statement.executeQuery("select count(*) from public.databasechangelog")) {
                        long pending = liquibase.listUnrunChangeSets(new Contexts(), new LabelExpression()).size();
                        if (!result.next() || result.getLong(1) + pending != liquibase.getDatabaseChangeLog().getChangeSets().size()) {
                            throw new IllegalStateException("Refusing an incomplete or unexpected migration history: " + module.database());
                        }
                        if (pending > 0) liquibase.update(new Contexts(), new LabelExpression());
                    }
                }
            }
        }
    }

    private static java.sql.Connection connect(Module module) throws Exception {
        String password = System.getenv("PHASE9_" + module.name().toUpperCase(java.util.Locale.ROOT) + "_PASSWORD");
        if (password == null || password.isBlank()) {
            throw new IllegalStateException("Missing isolated database password for " + module.name());
        }
        return DriverManager.getConnection("jdbc:postgresql://postgres:5432/" + module.database(),
                "phase9_" + module.name(), password);
    }

    private record Module(String name, String database, String changelog) {
    }
}
