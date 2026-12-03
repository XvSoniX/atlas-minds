package ir.atlasminds.monolith;

import ir.atlasminds.monolith.modules.auth.domain.enums.BusinessRole;
import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import ir.atlasminds.monolith.modules.auth.persistence.entity.RoleApplicationEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.RoleEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleApplicationRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.json.JsonMapper;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {"spring.profiles.active=test", "atlasminds.auth.otp.development-enabled=true", "atlasminds.auth.otp.development-code=12345"})
class ClinicMembershipIntegrationTest extends IsolatedAuthTest {
    @Autowired MockMvc mvc;
    @Autowired JwtEncoder encoder;
    @Autowired JsonMapper mapper;
    @Autowired RoleRepository roles;
    @Autowired RoleApplicationRepository applications;

    @Test
    void approvedClinicCanInviteAndEndCounselorMembership() throws Exception {
        if (roles.findByName("ROLE_USER").isEmpty()) roles.saveAndFlush(RoleEntity.create("ROLE_USER", "base", Instant.now()));
        if (roles.findByName("ROLE_COUNSELOR").isEmpty()) roles.saveAndFlush(RoleEntity.create("ROLE_COUNSELOR", "counselor", Instant.now()));
        UUID manager = register("clinic-phase-two");
        UUID counselor = register("counselor-phase-two");
        approved(manager, BusinessRole.CLINIC_MANAGER, "Manager", "Test", "09123456780");
        String managerAuth = token(manager, "ROLE_CLINIC_MANAGER");
        String counselorAuth = token(counselor, "ROLE_COUNSELOR");
        String adminAuth = token(UUID.fromString("00000000-0000-0000-0000-000000000001"), "ROLE_ADMIN");
        String response = mvc.perform(post("/api/v1/auth/organization-applications/CLINIC").header("Authorization", managerAuth)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Clinic\",\"centerType\":\"Clinic\",\"address\":\"Address\",\"telephone\":\"02112345678\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String clinic = mapper.readTree(response).get("id").asString();
        String base = "/api/v1/auth/organization-applications/" + clinic;
        mvc.perform(post(base + "/submit").header("Authorization", managerAuth)).andExpect(status().isBadRequest());
        mvc.perform(multipart(base + "/document").file(new MockMultipartFile("file", "license.pdf", "application/pdf", "%PDF-license".getBytes()))
                .header("Authorization", managerAuth).with(request -> { request.setMethod("PUT"); return request; })).andExpect(status().isNoContent());
        mvc.perform(post(base + "/submit").header("Authorization", managerAuth)).andExpect(status().isOk());
        mvc.perform(post("/api/v1/auth/admin/organization-applications/" + clinic + "/review").header("Authorization", adminAuth)
                .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"APPROVED\"}")).andExpect(status().isOk());
        UUID applicant = register("new-counselor-request");
        String applicantAuth = token(applicant, "ROLE_USER");
        String applicantDraft = mvc.perform(put("/api/v1/auth/role-applications/COUNSELOR").header("Authorization", applicantAuth)
                .contentType(MediaType.APPLICATION_JSON).content("{\"firstName\":\"Sara\",\"lastName\":\"Test\",\"mobile\":\"09123456782\",\"nationalId\":\"0012345679\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String applicantId = mapper.readTree(applicantDraft).get("id").asString();
        String applicantBase = "/api/v1/auth/role-applications/" + applicantId;
        mvc.perform(post(applicantBase + "/otp").header("Authorization", applicantAuth)).andExpect(status().isNoContent());
        mvc.perform(post(applicantBase + "/otp/verify").header("Authorization", applicantAuth).contentType(MediaType.APPLICATION_JSON)
                .content("{\"code\":\"12345\"}")).andExpect(status().isNoContent());
        mvc.perform(post("/api/v1/auth/clinics/" + clinic + "/counselors").header("Authorization", managerAuth)
                .contentType(MediaType.APPLICATION_JSON).content("{\"firstName\":\"Previous\",\"lastName\":\"Name\",\"mobile\":\"09123456782\"}"))
                .andExpect(status().isOk());
        String requestResult = mvc.perform(post(applicantBase + "/clinic-request").header("Authorization", applicantAuth)
                .contentType(MediaType.APPLICATION_JSON).content("{\"clinicId\":\"" + clinic + "\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COUNSELOR_REQUESTED")).andReturn().getResponse().getContentAsString();
        String requestId = mapper.readTree(requestResult).get("id").asString();
        String decisionPath = "/api/v1/auth/clinics/" + clinic + "/counselors/" + requestId + "/decision";
        mvc.perform(post(decisionPath).header("Authorization", applicantAuth).contentType(MediaType.APPLICATION_JSON).content("{\"approve\":true}"))
                .andExpect(status().isForbidden());
        mvc.perform(post(decisionPath).header("Authorization", managerAuth).contentType(MediaType.APPLICATION_JSON).content("{\"approve\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ACTIVE"));
        String invitation = mvc.perform(post("/api/v1/auth/clinics/" + clinic + "/counselors").header("Authorization", managerAuth)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"firstName\":\"Nima\",\"lastName\":\"Test\",\"mobile\":\"09123456781\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String id = mapper.readTree(invitation).get("id").asString();
        String roleResponse = mvc.perform(put("/api/v1/auth/role-applications/COUNSELOR").header("Authorization", counselorAuth)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"firstName\":\"Nima\",\"lastName\":\"Test\",\"mobile\":\"09123456781\",\"nationalId\":\"0012345679\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String roleId = mapper.readTree(roleResponse).get("id").asString();
        String roleBase = "/api/v1/auth/role-applications/" + roleId;
        mvc.perform(post(roleBase + "/otp").header("Authorization", counselorAuth)).andExpect(status().isNoContent());
        mvc.perform(post(roleBase + "/otp/verify").header("Authorization", counselorAuth).contentType(MediaType.APPLICATION_JSON)
                .content("{\"code\":\"12345\"}")).andExpect(status().isNoContent());
        mvc.perform(post(roleBase + "/clinic-request").header("Authorization", counselorAuth).contentType(MediaType.APPLICATION_JSON)
                .content("{\"clinicId\":\"" + clinic + "\"}")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COUNSELOR_REQUESTED"));
        mvc.perform(post("/api/v1/auth/clinics/" + clinic + "/counselors/" + id + "/decision").header("Authorization", managerAuth)
                .contentType(MediaType.APPLICATION_JSON).content("{\"approve\":true}")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/consulting/orgs/" + clinic).header("Authorization", counselorAuth)).andExpect(status().isOk());
        String secondResponse = mvc.perform(post("/api/v1/auth/organization-applications/CLINIC").header("Authorization", managerAuth)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Second Clinic\",\"centerType\":\"Clinic\",\"address\":\"Address\",\"telephone\":\"02112345678\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String secondClinic = mapper.readTree(secondResponse).get("id").asString();
        String secondBase = "/api/v1/auth/organization-applications/" + secondClinic;
        mvc.perform(multipart(secondBase + "/document").file(new MockMultipartFile("file", "license.pdf", "application/pdf", "%PDF-license".getBytes()))
                .header("Authorization", managerAuth).with(request -> { request.setMethod("PUT"); return request; })).andExpect(status().isNoContent());
        mvc.perform(post(secondBase + "/submit").header("Authorization", managerAuth)).andExpect(status().isOk());
        mvc.perform(post("/api/v1/auth/admin/organization-applications/" + secondClinic + "/review").header("Authorization", adminAuth)
                .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"APPROVED\"}")).andExpect(status().isOk());
        String secondInvitation = mvc.perform(post("/api/v1/auth/clinics/" + secondClinic + "/counselors").header("Authorization", managerAuth)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"firstName\":\"Nima\",\"lastName\":\"Test\",\"mobile\":\"09123456781\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String secondId = mapper.readTree(secondInvitation).get("id").asString();
        mvc.perform(get("/api/v1/auth/clinic-memberships").header("Authorization", counselorAuth)).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
        mvc.perform(delete("/api/v1/auth/clinics/" + clinic + "/counselors/" + id).header("Authorization", managerAuth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ENDED"));
        mvc.perform(post("/api/v1/auth/admin/organization-applications/" + clinic + "/reconcile").header("Authorization", adminAuth))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/consulting/orgs/" + clinic).header("Authorization", counselorAuth)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/consulting/orgs/" + secondClinic).header("Authorization", counselorAuth)).andExpect(status().isOk());
        mvc.perform(delete("/api/v1/auth/clinics/" + secondClinic + "/counselors/" + secondId).header("Authorization", managerAuth)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/consulting/reviews/queue").header("Authorization", counselorAuth)).andExpect(status().isForbidden());
    }

    private UUID register(String username) throws Exception {
        String response = mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"identifier\":\"" + username + "\",\"identifierType\":\"USERNAME\",\"password\":\"example-password\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(mapper.readTree(response).get("id").asString());
    }

    private void approved(UUID user, BusinessRole role, String firstName, String lastName, String mobile) {
        var application = new RoleApplicationEntity();
        application.setId(UUID.randomUUID()); application.setUserId(user); application.setRequestedRole(role);
        application.setStatus(RoleRequestStatus.APPROVED); application.setFirstName(firstName); application.setLastName(lastName);
        application.setMobile(mobile); application.setMobileVerified(true); application.setCreatedAt(Instant.now()); application.setUpdatedAt(Instant.now());
        applications.saveAndFlush(application);
    }

    private String token(UUID user, String role) {
        JwtClaimsSet claims = JwtClaimsSet.builder().subject(user.toString()).issuer("http://localhost:8081")
                .audience(List.of("atlasminds")).issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(300))
                .claim("roles", List.of(role)).build();
        return "Bearer " + encoder.encode(JwtEncoderParameters.from(JwsHeader.with(SignatureAlgorithm.RS256).build(), claims)).getTokenValue();
    }
}
