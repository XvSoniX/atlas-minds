package ir.atlasminds.monolith.platform.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationIdFilter extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger(CorrelationIdFilter.class);
    public static final String ATTRIBUTE = CorrelationIdFilter.class.getName() + ".id";
    private static final String HEADER = "X-Correlation-ID";

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        boolean userRequest = path.equals("/api/v1/users") || path.startsWith("/api/v1/users/");
        boolean adminRequest = path.equals("/api/v1/admin") || path.startsWith("/api/v1/admin/");
        String correlationId = resolve(request.getHeader(HEADER), userRequest, adminRequest);
        request.setAttribute(ATTRIBUTE, correlationId);
        response.setHeader(HEADER, correlationId);
        MDC.put("correlationId", correlationId);
        try {
            chain.doFilter(request, response);
        } finally {
            if (path.equals("/api/v1/consulting") || path.startsWith("/api/v1/consulting/")) {
                log.info("Request completed: correlationId={}, method={}, path={}, status={}",
                        correlationId, request.getMethod(), path, response.getStatus());
            }
            MDC.remove("correlationId");
        }
    }

    private static String resolve(String value, boolean userRequest, boolean adminRequest) {
        if (value != null) {
            try {
                String candidate = userRequest ? value.strip() : value;
                UUID parsed = UUID.fromString(candidate);
                if (parsed.toString().equalsIgnoreCase(candidate)) {
                    return userRequest || adminRequest ? parsed.toString() : value;
                }
            } catch (IllegalArgumentException ignored) {
                return UUID.randomUUID().toString();
            }
        }
        return UUID.randomUUID().toString();
    }
}
