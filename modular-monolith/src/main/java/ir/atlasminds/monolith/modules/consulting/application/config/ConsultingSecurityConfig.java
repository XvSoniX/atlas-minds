package ir.atlasminds.monolith.modules.consulting.application.config;

import ir.atlasminds.monolith.modules.consulting.application.exception.ConsultingSecurityErrorHandler;
import ir.atlasminds.monolith.platform.BusinessOrganizationAccess;
import java.util.UUID;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.authorization.AuthorizationDecision;

@Configuration
public class ConsultingSecurityConfig {
    @Bean
    @Order(4)
    SecurityFilterChain consultingSecurityFilterChain(HttpSecurity http, JwtDecoder decoder,
            JwtAuthenticationConverter converter, ConsultingSecurityErrorHandler errors, BusinessOrganizationAccess clinics) throws Exception {
        return http.securityMatcher("/api/v1/consulting/**")
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/v1/consulting/orgs").hasRole("ADMIN")
                        .requestMatchers("/api/v1/consulting/parent/reports/**", "/api/v1/consulting/parent/reports").hasRole("PARENT")
                        .requestMatchers("/api/v1/consulting/reports/**", "/api/v1/consulting/reports",
                                "/api/v1/consulting/orgs/*/reports/**", "/api/v1/consulting/export")
                        .access((authentication, context) -> clinicalAccess(authentication.get(), clinics))
                        .requestMatchers("/api/v1/consulting/reviews/**", "/api/v1/consulting/resolutions/**", "/api/v1/consulting/resolutions")
                        .access((authentication, context) -> clinicalAccess(authentication.get(), clinics))
                        .anyRequest().hasAnyRole("ADMIN", "SCHOOL_MANAGER", "CLINIC_MANAGER", "COUNSELOR", "PARENT"))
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

    private AuthorizationDecision clinicalAccess(org.springframework.security.core.Authentication auth, BusinessOrganizationAccess clinics) {
        if (auth == null || !auth.isAuthenticated()) return new AuthorizationDecision(false);
        var authorities = auth.getAuthorities();
        if (authorities.stream().anyMatch(role -> role.getAuthority().equals("ROLE_ADMIN") || role.getAuthority().equals("ROLE_CLINIC_MANAGER"))) return new AuthorizationDecision(true);
        if (authorities.stream().noneMatch(role -> role.getAuthority().equals("ROLE_COUNSELOR"))) return new AuthorizationDecision(false);
        try { return new AuthorizationDecision(clinics.hasActiveClinicMembership(UUID.fromString(auth.getName()))); }
        catch (IllegalArgumentException exception) { return new AuthorizationDecision(false); }
    }
}
