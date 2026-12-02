package ir.atlasminds.monolith.modules.consulting.application.config;

import ir.atlasminds.monolith.modules.consulting.application.exception.ConsultingSecurityErrorHandler;
import java.util.UUID;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class ConsultingSecurityConfig {
    @Bean
    @Order(4)
    SecurityFilterChain consultingSecurityFilterChain(HttpSecurity http, JwtDecoder decoder,
            JwtAuthenticationConverter converter, ConsultingSecurityErrorHandler errors) throws Exception {
        return http.securityMatcher("/api/v1/consulting/**")
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth.anyRequest().authenticated())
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
