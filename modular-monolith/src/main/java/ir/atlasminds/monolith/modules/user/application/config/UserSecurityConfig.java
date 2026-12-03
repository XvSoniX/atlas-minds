package ir.atlasminds.monolith.modules.user.application.config;

import ir.atlasminds.monolith.modules.user.application.exception.UserSecurityErrorHandler;
import java.util.UUID;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class UserSecurityConfig {
    @Bean
    @Order(2)
    SecurityFilterChain userSecurityFilterChain(HttpSecurity http, JwtDecoder decoder,
            JwtAuthenticationConverter converter, UserSecurityErrorHandler errors) throws Exception {
        return http.securityMatcher("/api/v1/users/**")
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth.anyRequest().hasAnyRole("ADMIN", "SCHOOL_MANAGER", "CLINIC_MANAGER", "COUNSELOR", "PARENT"))
                .exceptionHandling(exceptions -> exceptions.authenticationEntryPoint(errors).accessDeniedHandler(errors))
                .oauth2ResourceServer(oauth -> oauth.authenticationEntryPoint(errors).accessDeniedHandler(errors)
                        .jwt(jwt -> jwt.decoder(token -> requireUuidSubject(decoder.decode(token)))
                                .jwtAuthenticationConverter(converter)))
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .build();
    }

    private Jwt requireUuidSubject(Jwt jwt) {
        try {
            UUID.fromString(jwt.getSubject());
        } catch (IllegalArgumentException | NullPointerException exception) {
            throw new BadJwtException("Subject must be a UUID", exception);
        }
        return jwt;
    }
}
