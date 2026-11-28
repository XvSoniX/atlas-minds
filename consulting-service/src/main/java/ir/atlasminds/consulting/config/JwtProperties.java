package ir.atlasminds.consulting.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "atlasminds.jwt")
@Getter
@Setter
public class JwtProperties {

    private String publicKeyPath;
    private String issuer;
    private String audience;
}
