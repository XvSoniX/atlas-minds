package ir.atlasminds.monolith;

import ir.atlasminds.monolith.modules.auth.persistence.entity.RoleEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class UserMigrationIntegrationTest extends IsolatedAuthTest {
    @Autowired private MockMvc mvc;
    @Autowired private JwtEncoder encoder;
    @Autowired private JsonMapper mapper;
    @Autowired @Qualifier("authDataSource") private DataSource authDataSource;
    @Autowired @Qualifier("userDataSource") private DataSource userDataSource;
    @Autowired @Qualifier("authTransactionManager") private PlatformTransactionManager authManager;
    @Autowired @Qualifier("userTransactionManager") private PlatformTransactionManager userManager;
    @Autowired private RoleRepository roles;

    @Test
    void profileAccessAndDatabasesRemainIsolated() throws Exception {
        UUID owner = UUID.randomUUID();
        String ownerToken = token(owner.toString(), "ROLE_USER", "atlasminds");
        String otherToken = token(UUID.randomUUID().toString(), "ROLE_USER", "atlasminds");
        String adminToken = token(UUID.randomUUID().toString(), "ROLE_ADMIN", "atlasminds");
        JdbcTemplate auth = new JdbcTemplate(authDataSource);
        JdbcTemplate user = new JdbcTemplate(userDataSource);
        Integer authCount = auth.queryForObject("select count(*) from users", Integer.class);
        Integer userCount = user.queryForObject("select count(*) from users", Integer.class);
        String payload = "{\"authUserId\":\"" + owner + "\",\"firstName\":\" Sara \",\"lastName\":\"Ahmadi\",\"dateOfBirth\":\"" + LocalDate.now().minusYears(12) + "\"}";
        String created = mvc.perform(post("/api/v1/users").header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.firstName").value("Sara"))
                .andReturn().getResponse().getContentAsString();
        String id = mapper.readTree(created).get("id").asString();
        assertEquals(authCount, auth.queryForObject("select count(*) from users", Integer.class));
        assertEquals(userCount + 1, user.queryForObject("select count(*) from users", Integer.class));
        mvc.perform(post("/api/v1/users").header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON).content(payload)).andExpect(status().isConflict());
        mvc.perform(get("/api/v1/users/" + id).header("Authorization", "Bearer " + ownerToken)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/users/by-auth-id/" + owner).header("Authorization", "Bearer " + otherToken)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/users/by-auth-id/" + owner).header("Authorization", "Bearer " + adminToken)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/users/" + id).header("Authorization", "Bearer " + adminToken)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/users").header("Authorization", "Bearer " + otherToken)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/users").header("Authorization", "Bearer " + adminToken)).andExpect(status().isOk());
        String update = "{\"firstName\":\"Updated\",\"lastName\":\"Ahmadi\",\"dateOfBirth\":\"" + LocalDate.now().minusYears(12) + "\"}";
        mvc.perform(put("/api/v1/users/" + id).header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON).content(update)).andExpect(status().isForbidden());
        mvc.perform(put("/api/v1/users/" + id).header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON).content(update)).andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Updated"));
        mvc.perform(delete("/api/v1/users/" + id).header("Authorization", "Bearer " + adminToken)).andExpect(status().isForbidden());
        mvc.perform(delete("/api/v1/users/" + id).header("Authorization", "Bearer " + ownerToken)).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/users/" + id).header("Authorization", "Bearer " + ownerToken)).andExpect(status().isNotFound()).andExpect(jsonPath("$.errorCode").value("USER_NOT_FOUND"));
        assertEquals(userCount, user.queryForObject("select count(*) from users", Integer.class));
    }

    @Test
    void userRoutesRejectMissingInvalidAndNonUuidSubjects() throws Exception {
        mvc.perform(get("/api/v1/users")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/users").header("Authorization", "Bearer invalid")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/users").header("Authorization", "Bearer " + token("not-a-uuid", "ROLE_ADMIN", "atlasminds"))).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/users").header("Authorization", "Bearer " + token(UUID.randomUUID().toString(), "ROLE_ADMIN", "wrong"))).andExpect(status().isUnauthorized());
        String subject = UUID.randomUUID().toString();
        mvc.perform(get("/api/v1/users").header("Authorization", "Bearer " + token(subject, "ROLE_ADMIN", "atlasminds", "https://wrong.invalid", Instant.now().plusSeconds(600)))).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/users").header("Authorization", "Bearer " + token(subject, "ROLE_ADMIN", "atlasminds", "http://localhost:8081", Instant.now().minusSeconds(600)))).andExpect(status().isUnauthorized());
        String valid = token(subject, "ROLE_ADMIN", "atlasminds");
        int signatureIndex = valid.lastIndexOf('.') + 1;
        String forged = valid.substring(0, signatureIndex) + (valid.charAt(signatureIndex) == 'A' ? 'B' : 'A') + valid.substring(signatureIndex + 1);
        mvc.perform(get("/api/v1/users").header("Authorization", "Bearer " + forged)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/users").header("Authorization", "Bearer " + token(subject, "ADMIN", "atlasminds"))).andExpect(status().isForbidden());
    }

    @Test
    void requestValidationAndAgeErrorsKeepTheirContract() throws Exception {
        UUID owner = UUID.randomUUID();
        String bearer = "Bearer " + token(owner.toString(), "ROLE_USER", "atlasminds");
        mvc.perform(post("/api/v1/users").header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content("{\"authUserId\":\"" + owner + "\",\"firstName\":\"\",\"lastName\":\"Ahmadi\",\"dateOfBirth\":\"" + LocalDate.now().minusYears(12) + "\"}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value("VALIDATION_FAILED"));
        mvc.perform(post("/api/v1/users").header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content("{\"authUserId\":\"" + owner + "\",\"firstName\":\"Sara\",\"lastName\":\"Ahmadi\",\"dateOfBirth\":\"" + LocalDate.now().minusYears(5) + "\"}"))
                .andExpect(status().isUnprocessableContent()).andExpect(jsonPath("$.errorCode").value("AGE_OUT_OF_RANGE"));
        mvc.perform(post("/api/v1/users").header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content("{\"authUserId\":\"" + UUID.randomUUID() + "\",\"firstName\":\"Sara\",\"lastName\":\"Ahmadi\",\"dateOfBirth\":\"" + LocalDate.now().minusYears(12) + "\"}"))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.errorCode").value("PROFILE_ACCESS_DENIED"));
        mvc.perform(post("/api/v1/users").header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON).content("{"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value("MALFORMED_JSON"));
        mvc.perform(get("/api/v1/users/not-a-uuid").header("Authorization", bearer))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value("INVALID_ARGUMENT"));
    }

    @Test
    void paginationAndCorrelationIdsFollowUserServiceBehavior() throws Exception {
        String admin = "Bearer " + token(UUID.randomUUID().toString(), "ROLE_ADMIN", "atlasminds");
        String correlation = "AAAAAAAA-BBBB-CCCC-DDDD-EEEEEEEEEEEE";
        mvc.perform(get("/api/v1/users").param("size", "1000").header("Authorization", admin)
                .header("X-Correlation-ID", " " + correlation + " "))
                .andExpect(status().isOk()).andExpect(jsonPath("$.size").value(100))
                .andExpect(header().string("X-Correlation-ID", correlation.toLowerCase()));
        mvc.perform(get("/api/v1/users").header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.sort.sorted").value(true));
    }

    @Test
    void serviceOperationsJoinTheirOwnTransactionsAndRollBack() {
        JdbcTemplate auth = new JdbcTemplate(authDataSource);
        JdbcTemplate user = new JdbcTemplate(userDataSource);
        UUID owner = UUID.randomUUID();
        int userCount = user.queryForObject("select count(*) from users", Integer.class);
        int authCount = auth.queryForObject("select count(*) from users", Integer.class);
        new TransactionTemplate(userManager).executeWithoutResult(status -> {
            try {
                String body = "{\"authUserId\":\"" + owner + "\",\"firstName\":\"Sara\",\"lastName\":\"Ahmadi\",\"dateOfBirth\":\"" + LocalDate.now().minusYears(12) + "\"}";
                mvc.perform(post("/api/v1/users").header("Authorization", "Bearer " + token(owner.toString(), "ROLE_USER", "atlasminds"))
                        .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isCreated());
            } catch (Exception exception) {
                throw new IllegalStateException(exception);
            }
            assertEquals(userCount + 1, user.queryForObject("select count(*) from users", Integer.class));
            assertEquals(authCount, auth.queryForObject("select count(*) from users", Integer.class));
            status.setRollbackOnly();
        });
        assertEquals(userCount, user.queryForObject("select count(*) from users", Integer.class));
        if (roles.findByName("ROLE_USER").isEmpty()) {
            roles.saveAndFlush(RoleEntity.create("ROLE_USER", "User", Instant.now()));
        }
        new TransactionTemplate(authManager).executeWithoutResult(status -> {
            try {
                String body = "{\"identifier\":\"" + UUID.randomUUID() + "@example.com\",\"identifierType\":\"EMAIL\",\"password\":\"example-password\"}";
                mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                        .andExpect(status().isCreated());
            } catch (Exception exception) {
                throw new IllegalStateException(exception);
            }
            assertEquals(authCount + 1, auth.queryForObject("select count(*) from users", Integer.class));
            assertEquals(userCount, user.queryForObject("select count(*) from users", Integer.class));
            status.setRollbackOnly();
        });
        assertEquals(authCount, auth.queryForObject("select count(*) from users", Integer.class));
    }

    private String token(String subject, String role, String audience) {
        return token(subject, role, audience, "http://localhost:8081", Instant.now().plusSeconds(600));
    }

    private String token(String subject, String role, String audience, String issuer, Instant expiry) {
        JwtClaimsSet claims = JwtClaimsSet.builder().subject(subject).issuer(issuer)
                .audience(List.of(audience)).issuedAt(Instant.now().minusSeconds(1200)).expiresAt(expiry)
                .claim("roles", List.of(role)).build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(SignatureAlgorithm.RS256).build(), claims)).getTokenValue();
    }
}
