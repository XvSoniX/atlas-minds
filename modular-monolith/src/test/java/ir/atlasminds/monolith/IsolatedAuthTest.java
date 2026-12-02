package ir.atlasminds.monolith;

import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.util.Base64;

abstract class IsolatedAuthTest {
    static final KeyPair TEST_KEY = generateKey();
    static final Path TEST_KEY_PATH = writeKey();

    @DynamicPropertySource
    static void isolatedProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> "jdbc:h2:mem:auth_test;MODE=PostgreSQL;DB_CLOSE_DELAY=-1");
        registry.add("spring.datasource.username", () -> "sa");
        registry.add("spring.datasource.password", () -> "");
        registry.add("app.datasource.user.url", () -> "jdbc:h2:mem:user_test;MODE=PostgreSQL;DB_CLOSE_DELAY=-1");
        registry.add("app.datasource.user.username", () -> "sa");
        registry.add("app.datasource.user.password", () -> "");
        registry.add("app.user-schema", () -> "PUBLIC");
        registry.add("app.datasource.admin.url", () -> "jdbc:h2:mem:admin_test;MODE=PostgreSQL;DB_CLOSE_DELAY=-1");
        registry.add("app.datasource.admin.username", () -> "sa");
        registry.add("app.datasource.admin.password", () -> "");
        registry.add("app.admin-schema", () -> "PUBLIC");
        registry.add("app.datasource.consulting.url", () -> "jdbc:h2:mem:consulting_test;MODE=PostgreSQL;DB_CLOSE_DELAY=-1");
        registry.add("app.datasource.consulting.username", () -> "sa");
        registry.add("app.datasource.consulting.password", () -> "");
        registry.add("app.consulting-schema", () -> "PUBLIC");
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");
        registry.add("spring.jpa.properties.hibernate.default_schema", () -> "PUBLIC");
        registry.add("spring.liquibase.enabled", () -> "false");
        registry.add("management.health.mail.enabled", () -> "false");
        registry.add("atlasminds.auth.jwt.private-key-path", () -> TEST_KEY_PATH.toString());
    }

    private static KeyPair generateKey() {
        try {
            KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
            generator.initialize(2048);
            return generator.generateKeyPair();
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException(exception);
        }
    }

    private static Path writeKey() {
        try {
            Path path = Files.createTempFile("monolith-test-key-", ".pem");
            String encoded = Base64.getMimeEncoder(64, new byte[]{'\n'}).encodeToString(TEST_KEY.getPrivate().getEncoded());
            Files.writeString(path, "-----BEGIN PRIVATE KEY-----\n" + encoded + "\n-----END PRIVATE KEY-----\n");
            path.toFile().deleteOnExit();
            return path;
        } catch (IOException exception) {
            throw new IllegalStateException(exception);
        }
    }
}
