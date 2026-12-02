package ir.atlasminds.monolith.modules.auth.application.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@Setter
@Getter
@ConfigurationProperties(prefix = "atlasminds.auth.jwt")
public class JwtProperties {

    private String privateKeyPath = "./auth-service/keys/private.pem";
    private String issuer = "http://localhost:8081";
    private String audience = "atlasminds";
    private Duration accessTokenTtl = Duration.ofMinutes(15);
    private String keyId = "atlasminds-auth-rs256-1";

}
