package ir.atlasminds.monolith;

import ir.atlasminds.monolith.modules.auth.persistence.entity.RoleEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleRepository;
import ir.atlasminds.monolith.modules.user.persistence.entity.User;
import ir.atlasminds.monolith.modules.user.persistence.repository.UserRepository;
import jakarta.persistence.EntityManagerFactory;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.orm.jpa.EntityManagerFactoryInfo;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;

@SpringBootTest
class PersistenceIsolationTest extends IsolatedAuthTest {
    @Autowired @Qualifier("authDataSource") private DataSource authDataSource;
    @Autowired @Qualifier("userDataSource") private DataSource userDataSource;
    @Autowired @Qualifier("authEntityManagerFactory") private EntityManagerFactory authFactory;
    @Autowired @Qualifier("userEntityManagerFactory") private EntityManagerFactory userFactory;
    @Autowired @Qualifier("authTransactionManager") private PlatformTransactionManager authManager;
    @Autowired @Qualifier("userTransactionManager") private PlatformTransactionManager userManager;
    @Autowired private UserRepository users;
    @Autowired private RoleRepository roles;

    @Test
    void repositoriesAndRollbackUseTheirOwnPersistenceUnits() {
        assertSame(authFactory, ((JpaTransactionManager) authManager).getEntityManagerFactory());
        assertSame(userFactory, ((JpaTransactionManager) userManager).getEntityManagerFactory());
        assertSame(authDataSource, ((EntityManagerFactoryInfo) authFactory).getDataSource());
        assertSame(userDataSource, ((EntityManagerFactoryInfo) userFactory).getDataSource());
        JdbcTemplate auth = new JdbcTemplate(authDataSource);
        JdbcTemplate user = new JdbcTemplate(userDataSource);
        int authUsers = auth.queryForObject("select count(*) from users", Integer.class);
        int userProfiles = user.queryForObject("select count(*) from users", Integer.class);
        UUID subject = UUID.randomUUID();
        new TransactionTemplate(userManager).executeWithoutResult(status -> {
            users.saveAndFlush(new User(subject, "Sara", "Ahmadi", LocalDate.now().minusYears(12)));
            assertEquals(userProfiles + 1, user.queryForObject("select count(*) from users", Integer.class));
            assertEquals(authUsers, auth.queryForObject("select count(*) from users", Integer.class));
            status.setRollbackOnly();
        });
        assertFalse(users.existsByAuthUserId(subject));
        assertEquals(userProfiles, user.queryForObject("select count(*) from users", Integer.class));
        String role = "ROLE_ISOLATION_" + UUID.randomUUID();
        int authRoles = auth.queryForObject("select count(*) from roles", Integer.class);
        new TransactionTemplate(authManager).executeWithoutResult(status -> {
            roles.saveAndFlush(RoleEntity.create(role, "test", Instant.now()));
            assertEquals(authRoles + 1, auth.queryForObject("select count(*) from roles", Integer.class));
            assertEquals(userProfiles, user.queryForObject("select count(*) from users", Integer.class));
            status.setRollbackOnly();
        });
        assertFalse(roles.findByName(role).isPresent());
        assertEquals(authRoles, auth.queryForObject("select count(*) from roles", Integer.class));
    }
}
