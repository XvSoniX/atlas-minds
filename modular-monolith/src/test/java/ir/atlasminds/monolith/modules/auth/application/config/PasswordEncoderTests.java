package ir.atlasminds.monolith.modules.auth.application.config;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;

class PasswordEncoderTests {

    private final PasswordEncoder passwordEncoder = new SecurityConfig().passwordEncoder();

    @Test
    void encodesWithArgon2idAndVerifiesThroughMatches() {
        String rawPassword = "correct-horse-battery";

        String encoded = passwordEncoder.encode(rawPassword);
        String encodedAgain = passwordEncoder.encode(rawPassword);

        assertThat(encoded).startsWith("$argon2id$v=19$m=65536,t=3,p=1$");
        assertThat(encoded).isNotEqualTo(rawPassword);
        assertThat(encodedAgain).isNotEqualTo(encoded);
        assertThat(passwordEncoder.matches(rawPassword, encoded)).isTrue();
        assertThat(passwordEncoder.matches("wrong-password", encoded)).isFalse();
    }
}
