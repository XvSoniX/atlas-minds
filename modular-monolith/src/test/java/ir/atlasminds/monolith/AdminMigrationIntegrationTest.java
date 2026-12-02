package ir.atlasminds.monolith;

import ir.atlasminds.monolith.modules.auth.domain.enums.AccountStatusEnum;
import ir.atlasminds.monolith.modules.auth.persistence.entity.UserEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.RoleEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.UserRoleEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.UserRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.UserRoleRepository;
import ir.atlasminds.monolith.modules.admin.application.service.AuditLogService;
import ir.atlasminds.monolith.modules.admin.domain.AuditAction;
import ir.atlasminds.monolith.modules.admin.domain.AuditTargetType;
import java.time.Instant;
import java.util.List;
import java.util.Map;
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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AdminMigrationIntegrationTest extends IsolatedAuthTest {
    @Autowired private MockMvc mvc;
    @Autowired private JwtEncoder encoder;
    @Autowired private JsonMapper mapper;
    @Autowired private UserRepository users;
    @Autowired private RoleRepository roles;
    @Autowired private UserRoleRepository userRoles;
    @Autowired private AuditLogService auditLogs;
    @Autowired @Qualifier("adminTransactionManager") private PlatformTransactionManager adminManager;
    @Autowired @Qualifier("authDataSource") private DataSource authDataSource;
    @Autowired @Qualifier("userDataSource") private DataSource userDataSource;
    @Autowired @Qualifier("adminDataSource") private DataSource adminDataSource;

    @Test
    void rolesAssignmentsAndAuditUseSeparateDatabases() throws Exception {
        UUID actor = UUID.randomUUID();
        UUID correlation = UUID.randomUUID();
        String bearer = "Bearer " + token(actor.toString(), "ROLE_ADMIN", "http://localhost:8081", "atlasminds", Instant.now().plusSeconds(600));
        UUID userId = users.saveAndFlush(UserEntity.create(AccountStatusEnum.ACTIVE, Instant.now())).getId();
        JdbcTemplate admin = new JdbcTemplate(adminDataSource);
        JdbcTemplate auth = new JdbcTemplate(authDataSource);
        JdbcTemplate user = new JdbcTemplate(userDataSource);
        int initialAudits = admin.queryForObject("select count(*) from admin_audit_logs", Integer.class);
        int initialAuthUsers = auth.queryForObject("select count(*) from users", Integer.class);
        int initialProfiles = user.queryForObject("select count(*) from users", Integer.class);
        String name = "ROLE_TEST_" + UUID.randomUUID().toString().replace("-", "").toUpperCase();
        String create = "{\"name\":\"" + name + "\",\"description\":\"Example\",\"reason\":\"test\"}";
        String response = mvc.perform(post("/api/v1/admin/roles").header("Authorization", bearer)
                        .header("X-Correlation-ID", correlation).contentType(MediaType.APPLICATION_JSON).content(create))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.name").value(name)).andReturn().getResponse().getContentAsString();
        String roleId = mapper.readTree(response).get("id").asString();
        mvc.perform(post("/api/v1/admin/roles").header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON).content(create))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.errorCode").value("ROLE_CONFLICT"));
        mvc.perform(get("/api/v1/admin/roles").header("Authorization", bearer)).andExpect(status().isOk()).andExpect(jsonPath("$[0].id").exists());
        mvc.perform(put("/api/v1/admin/roles/" + roleId).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"" + name + "\",\"description\":\"Updated\",\"reason\":\"update\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.description").value("Updated"));
        String assignment = "{\"roleId\":\"" + roleId + "\",\"reason\":\"assign\"}";
        mvc.perform(post("/api/v1/admin/users/" + userId + "/roles").header("Authorization", bearer)
                .contentType(MediaType.APPLICATION_JSON).content(assignment)).andExpect(status().isNoContent());
        mvc.perform(post("/api/v1/admin/users/" + userId + "/roles").header("Authorization", bearer)
                .contentType(MediaType.APPLICATION_JSON).content(assignment)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("ROLE_ASSIGNMENT_CONFLICT"));
        mvc.perform(get("/api/v1/admin/users/" + userId + "/roles").header("Authorization", bearer))
                .andExpect(status().isOk()).andExpect(jsonPath("$.userId").value(userId.toString()));
        mvc.perform(delete("/api/v1/admin/roles/" + roleId).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\":\"delete\"}")).andExpect(status().isConflict()).andExpect(jsonPath("$.errorCode").value("ROLE_IN_USE"));
        mvc.perform(delete("/api/v1/admin/users/" + userId + "/roles/" + roleId).header("Authorization", bearer)
                .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"revoke\"}")).andExpect(status().isNoContent());
        mvc.perform(delete("/api/v1/admin/roles/" + roleId).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\":\"delete\"}")).andExpect(status().isNoContent());
        mvc.perform(post("/api/v1/admin/users/" + userId + "/roles").header("Authorization", bearer)
                .contentType(MediaType.APPLICATION_JSON).content(assignment)).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("NOT_FOUND"));
        mvc.perform(put("/api/v1/admin/roles/" + roleId).header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"" + name + "\",\"reason\":\"update\"}"))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.errorCode").value("NOT_FOUND"));
        mvc.perform(get("/api/v1/admin/users/" + UUID.randomUUID() + "/roles").header("Authorization", bearer))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.errorCode").value("NOT_FOUND"));
        String search = mvc.perform(get("/api/v1/admin/audit-logs").param("administratorId", actor.toString()).param("result", "SUCCESS").header("Authorization", bearer))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].administratorId").value(actor.toString()))
                .andReturn().getResponse().getContentAsString();
        String auditId = mapper.readTree(search).get("content").get(0).get("id").asString();
        mvc.perform(get("/api/v1/admin/audit-logs/" + auditId).header("Authorization", bearer)).andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("SUCCESS"));
        mvc.perform(get("/api/v1/admin/audit-logs").param("administratorId", actor.toString()).param("result", "FAILURE")
                .header("Authorization", bearer)).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(5));
        assertEquals(10, admin.queryForObject("select count(*) from admin_audit_logs where administrator_id = ?", Integer.class, actor));
        assertEquals(5, admin.queryForObject("select count(*) from admin_audit_logs where administrator_id = ? and result = 'FAILURE'", Integer.class, actor));
        assertEquals(1, admin.queryForObject("select count(*) from admin_audit_logs where correlation_id = ? and result = 'SUCCESS'", Integer.class, correlation));
        assertEquals(initialAudits + 10, admin.queryForObject("select count(*) from admin_audit_logs", Integer.class));
        assertEquals(initialAuthUsers, auth.queryForObject("select count(*) from users", Integer.class));
        assertEquals(initialProfiles, user.queryForObject("select count(*) from users", Integer.class));
    }

    @Test
    void adminRoutesEnforceTokenValidationAndInputErrors() throws Exception {
        String path = "/api/v1/admin/roles";
        String subject = UUID.randomUUID().toString();
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(get(path).header("Authorization", "Bearer invalid")).andExpect(status().isUnauthorized());
        mvc.perform(get(path).header("Authorization", "Bearer " + token(subject, "ROLE_USER", "http://localhost:8081", "atlasminds", Instant.now().plusSeconds(600)))).andExpect(status().isForbidden());
        mvc.perform(get(path).header("Authorization", "Bearer " + token(subject, "ADMIN", "http://localhost:8081", "atlasminds", Instant.now().plusSeconds(600)))).andExpect(status().isForbidden());
        mvc.perform(get(path).header("Authorization", "Bearer " + token("invalid", "ROLE_ADMIN", "http://localhost:8081", "atlasminds", Instant.now().plusSeconds(600)))).andExpect(status().isUnauthorized());
        mvc.perform(get(path).header("Authorization", "Bearer " + token(subject, "ROLE_ADMIN", "wrong", "atlasminds", Instant.now().plusSeconds(600)))).andExpect(status().isUnauthorized());
        mvc.perform(get(path).header("Authorization", "Bearer " + token(subject, "ROLE_ADMIN", "http://localhost:8081", "wrong", Instant.now().plusSeconds(600)))).andExpect(status().isUnauthorized());
        mvc.perform(get(path).header("Authorization", "Bearer " + token(subject, "ROLE_ADMIN", "http://localhost:8081", "atlasminds", Instant.now().minusSeconds(600)))).andExpect(status().isUnauthorized());
        String valid = token(subject, "ROLE_ADMIN", "http://localhost:8081", "atlasminds", Instant.now().plusSeconds(600));
        int index = valid.lastIndexOf('.') + 1;
        String forged = valid.substring(0, index) + (valid.charAt(index) == 'A' ? 'B' : 'A') + valid.substring(index + 1);
        mvc.perform(get(path).header("Authorization", "Bearer " + forged)).andExpect(status().isUnauthorized());
        mvc.perform(post(path).header("Authorization", "Bearer " + valid).contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"invalid\"}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errorCode").value("BAD_REQUEST"));
        mvc.perform(get("/api/v1/admin/audit-logs").param("targetId", subject).header("Authorization", "Bearer " + valid))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/admin/audit-logs/" + UUID.randomUUID()).header("Authorization", "Bearer " + valid))
                .andExpect(status().isNotFound());
    }

    @Test
    void lastAdministratorProtectionIsEnforcedAndAudited() throws Exception {
        UserEntity account = users.saveAndFlush(UserEntity.create(AccountStatusEnum.ACTIVE, Instant.now()));
        RoleEntity role = roles.findByName("ROLE_ADMIN").orElseGet(() -> roles.saveAndFlush(RoleEntity.create("ROLE_ADMIN", "Admin", Instant.now())));
        userRoles.saveAndFlush(UserRoleEntity.create(account, role, Instant.now()));
        String bearer = "Bearer " + token(UUID.randomUUID().toString(), "ROLE_ADMIN", "http://localhost:8081", "atlasminds", Instant.now().plusSeconds(600));
        mvc.perform(delete("/api/v1/admin/users/" + account.getId() + "/roles/" + role.getId())
                .header("Authorization", bearer).contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"test\"}"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.errorCode").value("LAST_ADMIN"));
        assertEquals(1, new JdbcTemplate(adminDataSource).queryForObject(
                "select count(*) from admin_audit_logs where target_id = ? and result = 'FAILURE'", Integer.class, account.getId()));
    }

    @Test
    void adminAuditServiceJoinsAdminTransactionAndRollsBack() {
        JdbcTemplate admin = new JdbcTemplate(adminDataSource);
        int before = admin.queryForObject("select count(*) from admin_audit_logs", Integer.class);
        new TransactionTemplate(adminManager).executeWithoutResult(status -> {
            auditLogs.recordAttempt(UUID.randomUUID(), AuditAction.ROLE_DELETED, AuditTargetType.ROLE,
                    UUID.randomUUID(), "test", null, UUID.randomUUID());
            status.setRollbackOnly();
        });
        assertEquals(before, admin.queryForObject("select count(*) from admin_audit_logs", Integer.class));
    }

    @Test
    void auditAttemptsPersistPendingThenFinalize() {
        UUID actor = UUID.randomUUID();
        UUID target = UUID.randomUUID();
        UUID correlation = UUID.randomUUID();
        var attempt = auditLogs.recordAttempt(actor, AuditAction.ROLE_DELETED, AuditTargetType.ROLE,
                target, "test", null, correlation);
        JdbcTemplate admin = new JdbcTemplate(adminDataSource);
        assertEquals("PENDING", admin.queryForObject("select result from admin_audit_logs where id = ?", String.class, attempt.getId()));
        auditLogs.finalizeFailure(attempt.getId(), null, Map.of("downstreamOutcome", "REJECTED"));
        assertEquals("FAILURE", admin.queryForObject("select result from admin_audit_logs where id = ?", String.class, attempt.getId()));
        assertEquals(actor, admin.queryForObject("select administrator_id from admin_audit_logs where id = ?", UUID.class, attempt.getId()));
        assertEquals(target, admin.queryForObject("select target_id from admin_audit_logs where id = ?", UUID.class, attempt.getId()));
        assertEquals(correlation, admin.queryForObject("select correlation_id from admin_audit_logs where id = ?", UUID.class, attempt.getId()));
    }

    private String token(String subject, String role, String issuer, String audience, Instant expiration) {
        JwtClaimsSet claims = JwtClaimsSet.builder().subject(subject).issuer(issuer).audience(List.of(audience))
                .issuedAt(Instant.now().minusSeconds(1200)).expiresAt(expiration).claim("roles", List.of(role)).build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(SignatureAlgorithm.RS256).build(), claims)).getTokenValue();
    }
}
