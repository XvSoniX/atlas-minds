package ir.atlasminds.monolith;

import ir.atlasminds.monolith.modules.auth.persistence.entity.RoleEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.security.interfaces.RSAPublicKey;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AuthMigrationIntegrationTest extends IsolatedAuthTest {
    @Autowired private MockMvc mvc;
    @Autowired private RoleRepository roleRepository;
    @Autowired private JwtDecoder decoder;
    @Autowired private JwtEncoder encoder;
    @Autowired private JsonMapper jsonMapper;

    @Test
    void registrationLoginJwtRolesAndRefreshUseIsolatedPersistence() throws Exception {
        if (roleRepository.findByName("ROLE_USER").isEmpty()) {
            roleRepository.saveAndFlush(RoleEntity.create("ROLE_USER", "User", Instant.now()));
        }
        String credentials = """
                {"identifier":"migration@example.com","identifierType":"EMAIL","password":"example-password"}
                """;
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(credentials))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("PENDING_VERIFICATION"))
                .andExpect(jsonPath("$.password").doesNotExist());
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(credentials.replace("example-password", "incorrect-password")))
                .andExpect(status().isUnauthorized());
        String login = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(credentials))
                .andExpect(status().isOk()).andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andReturn().getResponse().getContentAsString();
        JsonNode response = jsonMapper.readTree(login);
        String accessToken = response.get("accessToken").asString();
        String refreshToken = response.get("refreshToken").asString();
        Jwt jwt = decoder.decode(accessToken);
        assertEquals("RS256", jwt.getHeaders().get("alg"));
        assertEquals("atlasminds-auth-rs256-1", jwt.getHeaders().get("kid"));
        assertEquals("http://localhost:8081", jwt.getIssuer().toString());
        assertTrue(jwt.getAudience().contains("atlasminds"));
        assertTrue(jwt.getClaimAsStringList("roles").contains("ROLE_USER"));
        assertEquals(jwt.getSubject(), NimbusJwtDecoder.withPublicKey((RSAPublicKey) TEST_KEY.getPublic())
                .build().decode(accessToken).getSubject());
        mvc.perform(get("/api/v1/auth/roles/me").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/users/by-auth-id/" + jwt.getSubject()).header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/auth/admin/roles").header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isForbidden());
        String refreshed = mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + refreshToken + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertNotEquals(refreshToken, jsonMapper.readTree(refreshed).get("refreshToken").asString());
        mvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + refreshToken + "\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void protectedRoutesRejectMissingAndMalformedTokens() throws Exception {
        mvc.perform(get("/api/v1/auth/roles/me")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/auth/roles/me").header("Authorization", "Bearer invalid"))
                .andExpect(status().isUnauthorized());
        String expiredToken = signedToken("http://localhost:8081", List.of("ROLE_USER"), Instant.now().minusSeconds(600));
        mvc.perform(get("/api/v1/auth/roles/me").header("Authorization", "Bearer " + expiredToken))
                .andExpect(status().isUnauthorized());
        String wrongIssuer = signedToken("https://wrong.invalid", List.of("ROLE_USER"), Instant.now().plusSeconds(600));
        mvc.perform(get("/api/v1/auth/roles/me").header("Authorization", "Bearer " + wrongIssuer))
                .andExpect(status().isUnauthorized());
        String adminToken = signedToken("http://localhost:8081", List.of("ROLE_ADMIN"), Instant.now().plusSeconds(600));
        mvc.perform(get("/api/v1/auth/admin/roles").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        int signatureIndex = adminToken.lastIndexOf('.') + 1;
        String forgedToken = adminToken.substring(0, signatureIndex)
                + (adminToken.charAt(signatureIndex) == 'A' ? 'B' : 'A') + adminToken.substring(signatureIndex + 1);
        mvc.perform(get("/api/v1/auth/admin/roles").header("Authorization", "Bearer " + forgedToken))
                .andExpect(status().isUnauthorized());
    }

    private String signedToken(String issuer, List<String> roles, Instant expires) {
        JwtClaimsSet claims = JwtClaimsSet.builder().subject("00000000-0000-0000-0000-000000000001")
                .issuer(issuer).audience(List.of("atlasminds")).issuedAt(Instant.now().minusSeconds(1200))
                .expiresAt(expires).claim("roles", roles).build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(SignatureAlgorithm.RS256).build(), claims))
                .getTokenValue();
    }
}
