package ir.atlasminds.monolith;

import ir.atlasminds.monolith.modules.consulting.domain.enums.OrganizationStatus;
import ir.atlasminds.monolith.modules.consulting.domain.enums.OrganizationType;
import ir.atlasminds.monolith.modules.consulting.persistence.entity.Organization;
import ir.atlasminds.monolith.modules.consulting.persistence.repository.OrganizationRepository;
import jakarta.persistence.EntityManagerFactory;
import java.time.Instant;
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
import org.springframework.orm.jpa.EntityManagerFactoryInfo;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class ConsultingMigrationIntegrationTest extends IsolatedAuthTest {
    @Autowired private MockMvc mvc;
    @Autowired private JwtEncoder encoder;
    @Autowired private JsonMapper mapper;
    @Autowired private OrganizationRepository organizations;
    @Autowired @Qualifier("consultingDataSource") private DataSource consulting;
    @Autowired @Qualifier("authDataSource") private DataSource auth;
    @Autowired @Qualifier("userDataSource") private DataSource user;
    @Autowired @Qualifier("adminDataSource") private DataSource admin;
    @Autowired @Qualifier("consultingEntityManagerFactory") private EntityManagerFactory factory;
    @Autowired @Qualifier("consultingTransactionManager") private PlatformTransactionManager manager;

    @Test
    void tokenValidationAndTenantAuthorization() throws Exception {
        String path = "/api/v1/consulting/me/memberships";
        String subject = UUID.randomUUID().toString();
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(get(path).header("Authorization", "Bearer invalid")).andExpect(status().isUnauthorized());
        for (String token : List.of(token("invalid", "http://localhost:8081", "atlasminds", Instant.now().plusSeconds(600)),
                token(subject, "wrong", "atlasminds", Instant.now().plusSeconds(600)),
                token(subject, "http://localhost:8081", "wrong", Instant.now().plusSeconds(600)),
                token(subject, "http://localhost:8081", "atlasminds", Instant.now().minusSeconds(600)))) {
            mvc.perform(get(path).header("Authorization", "Bearer " + token)).andExpect(status().isUnauthorized());
        }
        String valid = token(subject, "http://localhost:8081", "atlasminds", Instant.now().plusSeconds(600));
        int index = valid.lastIndexOf('.') + 1;
        String forged = valid.substring(0, index) + (valid.charAt(index) == 'A' ? 'B' : 'A') + valid.substring(index + 1);
        mvc.perform(get(path).header("Authorization", "Bearer " + forged)).andExpect(status().isUnauthorized());
        mvc.perform(get(path).header("Authorization", "Bearer " + valid)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/consulting/orgs/" + UUID.randomUUID() + "/members")
                .header("Authorization", "Bearer " + valid)).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/consulting/orgs").header("Authorization", "Bearer " + valid)
                .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"\",\"type\":\"CLINIC\",\"quotaLimit\":50}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value("VALIDATION_FAILED"));
    }

    @Test
    void organizationCreationAndDatabaseRollbackStayIsolated() throws Exception {
        assertSame(factory, ((JpaTransactionManager) manager).getEntityManagerFactory());
        assertSame(consulting, ((EntityManagerFactoryInfo) factory).getDataSource());
        JdbcTemplate database = new JdbcTemplate(consulting);
        int before = database.queryForObject("select count(*) from organizations", Integer.class);
        int authBefore = new JdbcTemplate(auth).queryForObject("select count(*) from users", Integer.class);
        int userBefore = new JdbcTemplate(user).queryForObject("select count(*) from users", Integer.class);
        int adminBefore = new JdbcTemplate(admin).queryForObject("select count(*) from admin_audit_logs", Integer.class);
        new TransactionTemplate(manager).executeWithoutResult(status -> {
            organizations.saveAndFlush(new Organization("rollback", OrganizationType.CLINIC, OrganizationStatus.ACTIVE, 1));
            assertEquals(before + 1, database.queryForObject("select count(*) from organizations", Integer.class));
            status.setRollbackOnly();
        });
        assertEquals(before, database.queryForObject("select count(*) from organizations", Integer.class));
        String bearer = "Bearer " + token(UUID.randomUUID().toString(), "http://localhost:8081", "atlasminds", Instant.now().plusSeconds(600));
        String response = mvc.perform(post("/api/v1/consulting/orgs").header("Authorization", bearer)
                .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Clinic\",\"type\":\"CLINIC\",\"quotaLimit\":50}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = mapper.readTree(response).get("id").asString();
        mvc.perform(get("/api/v1/consulting/orgs/" + id + "/members").header("Authorization", bearer))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].role").value("CLINIC_ADMIN"));
        assertEquals(before + 1, database.queryForObject("select count(*) from organizations", Integer.class));
        assertEquals(authBefore, new JdbcTemplate(auth).queryForObject("select count(*) from users", Integer.class));
        assertEquals(userBefore, new JdbcTemplate(user).queryForObject("select count(*) from users", Integer.class));
        assertEquals(adminBefore, new JdbcTemplate(admin).queryForObject("select count(*) from admin_audit_logs", Integer.class));
    }

    private String token(String subject, String issuer, String audience, Instant expiration) {
        JwtClaimsSet claims = JwtClaimsSet.builder().subject(subject).issuer(issuer).audience(List.of(audience))
                .issuedAt(Instant.now().minusSeconds(1200)).expiresAt(expiration).claim("roles", List.of("ROLE_USER")).build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(SignatureAlgorithm.RS256).build(), claims)).getTokenValue();
    }
}
