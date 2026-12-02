package ir.atlasminds.monolith.modules.admin.application.config;

import ir.atlasminds.monolith.modules.admin.application.exception.AdminSecurityErrorHandler;
import java.util.UUID;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableScheduling
public class AdminSecurityConfig {
    @Bean
    @Order(3)
    SecurityFilterChain adminSecurityFilterChain(HttpSecurity http, JwtDecoder decoder,
            JwtAuthenticationConverter converter, AdminSecurityErrorHandler errors) throws Exception {
        return http.securityMatcher("/api/v1/admin/**")
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth.anyRequest().hasRole("ADMIN"))
                .exceptionHandling(exceptions -> exceptions.authenticationEntryPoint(errors).accessDeniedHandler(errors))
                .oauth2ResourceServer(oauth -> oauth.authenticationEntryPoint(errors).accessDeniedHandler(errors)
                        .jwt(jwt -> jwt.decoder(token -> {
                            var decoded = decoder.decode(token);
                            try {
                                UUID.fromString(decoded.getSubject());
                            } catch (IllegalArgumentException | NullPointerException exception) {
                                throw new BadJwtException("Subject must be a UUID", exception);
                            }
                            return decoded;
                        }).jwtAuthenticationConverter(converter)))
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .build();
    }
}
