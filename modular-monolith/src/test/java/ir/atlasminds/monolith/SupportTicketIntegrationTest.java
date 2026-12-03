package ir.atlasminds.monolith;

import ir.atlasminds.monolith.modules.auth.persistence.entity.RoleEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @AutoConfigureMockMvc
class SupportTicketIntegrationTest extends IsolatedAuthTest {
    @Autowired MockMvc mvc;
    @Autowired JwtEncoder encoder;
    @Autowired JsonMapper mapper;
    @Autowired RoleRepository roles;

    @Test void ownerAndAdminCanUseSupportWithoutExposingOtherTickets() throws Exception {
        if (roles.findByName("ROLE_USER").isEmpty()) roles.saveAndFlush(RoleEntity.create("ROLE_USER", "base", Instant.now()));
        UUID owner = register("support-owner"), other = register("support-other"), admin = register("support-admin");
        String ownerToken = token(owner, "ROLE_USER"), otherToken = token(other, "ROLE_USER"), adminToken = token(admin, "ROLE_ADMIN");
        String created = mvc.perform(post("/api/v1/auth/support/tickets").header("Authorization", ownerToken)
                .contentType(MediaType.APPLICATION_JSON).content("{\"subject\":\"Help\",\"message\":\"Please help\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String id = mapper.readTree(created).get("id").asString();
        mvc.perform(get("/api/v1/auth/support/tickets").header("Authorization", otherToken)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/v1/auth/admin/support/tickets").header("Authorization", otherToken)).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/auth/admin/support/tickets/" + id + "/reply").header("Authorization", otherToken)
                .contentType(MediaType.APPLICATION_JSON).content("{\"message\":\"No\"}")).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/auth/admin/support/tickets/" + id + "/reply").header("Authorization", adminToken)
                .contentType(MediaType.APPLICATION_JSON).content("{\"message\":\"Done\"}")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/auth/support/tickets").header("Authorization", ownerToken)).andExpect(status().isOk()).andExpect(jsonPath("$[0].reply").value("Done"));
        mvc.perform(post("/api/v1/auth/admin/support/tickets/" + id + "/reply").header("Authorization", adminToken)
                .contentType(MediaType.APPLICATION_JSON).content("{\"message\":\"Again\"}")).andExpect(status().isConflict());
    }

    private UUID register(String name) throws Exception {
        String result = mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"identifier\":\"" + name + "\",\"identifierType\":\"USERNAME\",\"password\":\"example-password\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(mapper.readTree(result).get("id").asString());
    }
    private String token(UUID id, String role) {
        var claims = JwtClaimsSet.builder().subject(id.toString()).issuer("http://localhost:8081").audience(List.of("atlasminds"))
                .issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(300)).claim("roles", List.of(role)).build();
        return "Bearer " + encoder.encode(JwtEncoderParameters.from(JwsHeader.with(SignatureAlgorithm.RS256).build(), claims)).getTokenValue();
    }
}
