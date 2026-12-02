package ir.atlasminds.monolith;

import com.zaxxer.hikari.HikariDataSource;
import jakarta.persistence.EntityManagerFactory;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.orm.jpa.EntityManagerFactoryInfo;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.transaction.PlatformTransactionManager;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class DatabaseConfigurationTest extends IsolatedAuthTest {
    @Autowired private Map<String, HikariDataSource> dataSources;
    @Autowired private Map<String, EntityManagerFactory> factories;
    @Autowired private Map<String, PlatformTransactionManager> managers;

    @Test
    void eachPersistenceUnitOwnsOnlyItsModuleAndItsPool() {
        for (String module : new String[]{"auth", "user", "admin", "consulting"}) {
            EntityManagerFactory factory = factories.get(module + "EntityManagerFactory");
            assertNotNull(factory);
            assertSame(dataSources.get(module + "DataSource"), ((EntityManagerFactoryInfo) factory).getDataSource());
            assertSame(factory, ((JpaTransactionManager) managers.get(module + "TransactionManager")).getEntityManagerFactory());
            assertFalse(factory.getMetamodel().getEntities().isEmpty());
            factory.getMetamodel().getEntities().forEach(entity -> assertTrue(
                    entity.getJavaType().getPackageName().startsWith("ir.atlasminds.monolith.modules." + module + ".persistence.entity"),
                    entity.getJavaType().getName()));
        }
    }

    @Test
    void poolsBindTheirIndependentLimitsAndTimeouts() {
        checkPool("auth", 4, 1);
        checkPool("user", 2, 1);
        checkPool("admin", 2, 0);
        checkPool("consulting", 3, 1);
    }

    private void checkPool(String module, int maximum, int minimum) {
        HikariDataSource pool = dataSources.get(module + "DataSource");
        assertEquals(maximum, pool.getMaximumPoolSize());
        assertEquals(minimum, pool.getMinimumIdle());
        assertEquals(30000, pool.getConnectionTimeout());
        assertEquals(600000, pool.getIdleTimeout());
        assertEquals(1800000, pool.getMaxLifetime());
        assertEquals(5000, pool.getValidationTimeout());
        assertEquals(0, pool.getLeakDetectionThreshold());
        assertEquals(1, pool.getInitializationFailTimeout());
    }
}
