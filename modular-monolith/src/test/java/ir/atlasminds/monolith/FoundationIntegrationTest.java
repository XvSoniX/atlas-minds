package ir.atlasminds.monolith;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class FoundationIntegrationTest extends IsolatedAuthTest {
    @Autowired
    private MockMvc mvc;

    @Test
    void swaggerDocumentationIsAvailable() throws Exception {
        mvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paths").exists());
        mvc.perform(get("/swagger-ui/index.html")).andExpect(status().isOk());
    }

    @Test
    void healthAndReadinessAreAvailableWithIsolatedDatabase() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mvc.perform(get("/actuator/health/liveness")).andExpect(status().isOk());
        mvc.perform(get("/actuator/health/readiness")).andExpect(status().isOk());
    }

    @Test
    void unimplementedRoutesAreDeniedAndCorrelationIsMaintained() throws Exception {
        String correlationId = UUID.randomUUID().toString();
        mvc.perform(get("/api/v1/unimplemented").header("X-Correlation-ID", correlationId))
                .andExpect(status().isForbidden())
                .andExpect(header().string("X-Correlation-ID", correlationId));
    }

    @Test
    void invalidCorrelationIdIsReplaced() throws Exception {
        MvcResult result = mvc.perform(get("/actuator/health").header("X-Correlation-ID", "invalid"))
                .andExpect(status().isOk()).andReturn();
        assertNotNull(UUID.fromString(result.getResponse().getHeader("X-Correlation-ID")));
    }
}
