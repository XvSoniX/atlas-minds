package ir.atlasminds.consulting.config;

import ir.atlasminds.consulting.security.JwtRoleAuthoritiesConverter;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.DefaultResourceLoader;
import org.springframework.core.io.Resource;
import org.springframework.core.io.ResourceLoader;
import org.springframework.security.converter.RsaKeyConverters;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimNames;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;

import java.io.IOException;
import java.io.InputStream;
import java.security.interfaces.RSAPublicKey;
import java.util.UUID;

@Configuration
@EnableConfigurationProperties(JwtProperties.class)
public class JwtConfig {

    private final ResourceLoader resourceLoader = new DefaultResourceLoader();

    @Bean
    public JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setPrincipalClaimName(JwtClaimNames.SUB);
        converter.setJwtGrantedAuthoritiesConverter(new JwtRoleAuthoritiesConverter());
        return converter;
    }

    @Bean
    public JwtDecoder jwtDecoder(JwtProperties properties) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withPublicKey(loadPublicKey(properties.getPublicKeyPath()))
                .signatureAlgorithm(SignatureAlgorithm.RS256)
                .build();
        decoder.setJwtValidator(validator(properties.getIssuer(), properties.getAudience()));
        return decoder;
    }

    private OAuth2TokenValidator<Jwt> validator(String issuer, String audience) {
        return new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(issuer),
                token -> requireAudience(token, audience),
                this::requireSubject
        );
    }

    private OAuth2TokenValidatorResult requireAudience(Jwt token, String audience) {
        if (token.getAudience() == null || !token.getAudience().contains(audience)) {
            return OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Audience does not match", null));
        }
        return OAuth2TokenValidatorResult.success();
    }

    private OAuth2TokenValidatorResult requireSubject(Jwt token) {
        String subject = token.getSubject();
        if (subject == null || subject.isBlank()) {
            return OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Subject is missing", null));
        }
        try {
            UUID.fromString(subject);
        } catch (IllegalArgumentException e) {
            return OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Subject must be a UUID", null));
        }
        return OAuth2TokenValidatorResult.success();
    }

    private RSAPublicKey loadPublicKey(String path) {
        try {
            Resource resource = resourceLoader.getResource(path.startsWith("classpath:") || path.startsWith("file:") ? path : "file:" + path);
            try (InputStream is = resource.getInputStream()) {
                return RsaKeyConverters.x509().convert(is);
            }
        } catch (IOException e) {
            throw new IllegalStateException("Failed to load JWT public key from " + path, e);
        }
    }
}
