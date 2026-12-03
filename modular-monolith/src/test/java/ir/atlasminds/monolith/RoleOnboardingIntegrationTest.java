package ir.atlasminds.monolith;

import ir.atlasminds.monolith.modules.auth.persistence.entity.RoleEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleRepository;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {"spring.profiles.active=test", "atlasminds.auth.otp.development-enabled=true", "atlasminds.auth.otp.development-code=12345"})
class RoleOnboardingIntegrationTest extends IsolatedAuthTest {
    @Autowired MockMvc mvc;
    @Autowired RoleRepository roles;
    @Autowired JwtEncoder encoder;
    @Autowired JsonMapper mapper;

    @BeforeEach
    void setup() {
        for (String name : List.of("ROLE_USER", "ROLE_PARENT", "ROLE_COUNSELOR", "ROLE_SCHOOL_MANAGER", "ROLE_CLINIC_MANAGER")) {
            if (roles.findByName(name).isEmpty()) roles.saveAndFlush(RoleEntity.create(name, name, Instant.now()));
        }
    }

    @Test
    void parentMustVerifyMobileAndBeApprovedBeforeBusinessAccess() throws Exception {
        String credentials = "{\"identifier\":\"parent-onboarding\",\"identifierType\":\"USERNAME\",\"password\":\"example-password\"}";
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(credentials)).andExpect(status().isCreated());
        String login = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(credentials))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String token = mapper.readTree(login).get("accessToken").asString();
        String auth = "Bearer " + token;
        mvc.perform(get("/api/v1/users/by-auth-id/00000000-0000-0000-0000-000000000001").header("Authorization", auth)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/consulting/orgs/me").header("Authorization", auth)).andExpect(status().isForbidden());
        String draft = "{\"firstName\":\"Ali\",\"lastName\":\"Test\",\"nationalId\":\"0012345679\",\"mobile\":\"09123456789\"}";
        String created = mvc.perform(put("/api/v1/auth/role-applications/PARENT").header("Authorization", auth)
                        .contentType(MediaType.APPLICATION_JSON).content(draft)).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRAFT")).andReturn().getResponse().getContentAsString();
        String id = mapper.readTree(created).get("id").asString();
        String base = "/api/v1/auth/role-applications/" + id;
        mvc.perform(post(base + "/submit").header("Authorization", auth)).andExpect(status().isBadRequest());
        mvc.perform(post(base + "/otp").header("Authorization", auth)).andExpect(status().isNoContent());
        mvc.perform(post(base + "/otp/verify").header("Authorization", auth).contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"00000\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post(base + "/otp/verify").header("Authorization", auth).contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"12345\"}"))
                .andExpect(status().isNoContent());
        mvc.perform(post(base + "/submit").header("Authorization", auth)).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"));
        mvc.perform(post("/api/v1/auth/admin/role-applications/" + id + "/review").header("Authorization", "Bearer " + adminToken())
                .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"CHANGES_REQUESTED\",\"note\":\"Please correct the name\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CHANGES_REQUESTED"));
        mvc.perform(put("/api/v1/auth/role-applications/PARENT").header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content(draft)).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DRAFT"));
        mvc.perform(post(base + "/submit").header("Authorization", auth)).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"));
        mvc.perform(get("/api/v1/auth/admin/role-applications").header("Authorization", auth)).andExpect(status().isForbidden());
        String admin = "Bearer " + adminToken();
        String userId = mapper.readTree(login).get("id").asString();
        String parentRoleId = roles.findByName("ROLE_PARENT").orElseThrow().getId().toString();
        mvc.perform(post("/api/v1/auth/admin/users/" + userId + "/roles").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content("{\"roleId\":\"" + parentRoleId + "\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/auth/admin/role-applications/" + id + "/review").header("Authorization", admin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"APPROVED\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("APPROVED"));
        String newLogin = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(credentials))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String newToken = mapper.readTree(newLogin).get("accessToken").asString();
        mvc.perform(get("/api/v1/auth/roles/me").header("Authorization", "Bearer " + newToken))
                .andExpect(status().isOk()).andExpect(jsonPath("$.roles[0]").value("ROLE_PARENT"));
    }

    @Test
    void managerRequiresVerifiedPhoneAndDocumentAndCanApplyForMultipleRoles() throws Exception {
        String credentials = "{\"identifier\":\"manager-onboarding\",\"identifierType\":\"USERNAME\",\"password\":\"example-password\"}";
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(credentials)).andExpect(status().isCreated());
        String login = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(credentials))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String auth = "Bearer " + mapper.readTree(login).get("accessToken").asString();
        String draft = "{\"firstName\":\"Sara\",\"lastName\":\"Test\",\"nationalId\":\"0012345679\",\"mobile\":\"09123456780\",\"organizationName\":\"School\"}";
        String created = mvc.perform(put("/api/v1/auth/role-applications/SCHOOL_MANAGER").header("Authorization", auth)
                        .contentType(MediaType.APPLICATION_JSON).content(draft)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String id = mapper.readTree(created).get("id").asString();
        String base = "/api/v1/auth/role-applications/" + id;
        mvc.perform(put("/api/v1/auth/role-applications/SCHOOL_MANAGER").header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content(draft.replace("09123456780", "0912345678"))).andExpect(status().isOk());
        mvc.perform(post(base + "/otp").header("Authorization", auth)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("شماره موبایل باید ۱۱ رقم باشد و با ۰۹ شروع شود."));
        mvc.perform(put("/api/v1/auth/role-applications/SCHOOL_MANAGER").header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content(draft)).andExpect(status().isOk());
        mvc.perform(post(base + "/otp").header("Authorization", auth)).andExpect(status().isNoContent());
        mvc.perform(post(base + "/otp/verify").header("Authorization", auth).contentType(MediaType.APPLICATION_JSON)
                .content("{\"code\":\"12345\"}")).andExpect(status().isNoContent());
        mvc.perform(post(base + "/submit").header("Authorization", auth)).andExpect(status().isBadRequest());
        MockMultipartFile invalid = new MockMultipartFile("file", "bad.pdf", "application/pdf", "invalid".getBytes());
        mvc.perform(multipart(base + "/document").file(invalid).header("Authorization", auth)
                .with(request -> { request.setMethod("PUT"); return request; })).andExpect(status().isBadRequest());
        MockMultipartFile valid = new MockMultipartFile("file", "proof.pdf", "application/pdf", "%PDF-example".getBytes());
        mvc.perform(multipart(base + "/document").file(valid).header("Authorization", auth)
                .with(request -> { request.setMethod("PUT"); return request; })).andExpect(status().isNoContent());
        mvc.perform(put("/api/v1/auth/role-applications/SCHOOL_MANAGER").header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content(draft.replace("0012345679", "001234567")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.mobileVerified").value(true));
        mvc.perform(post(base + "/submit").header("Authorization", auth)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("کد ملی باید دقیقاً ۱۰ رقم باشد؛ آن را بررسی و پیش‌نویس را ذخیره کنید."));
        mvc.perform(put("/api/v1/auth/role-applications/SCHOOL_MANAGER").header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content(draft.replace("0012345679", "0012345678"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.mobileVerified").value(true));
        mvc.perform(post(base + "/submit").header("Authorization", auth)).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"));
        mvc.perform(post("/api/v1/auth/organization-applications/SCHOOL").header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"School\"}")).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/auth/admin/role-applications/" + id + "/review").header("Authorization", "Bearer " + adminToken())
                .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"APPROVED\"}")).andExpect(status().isOk());
        String school = mvc.perform(post("/api/v1/auth/organization-applications/SCHOOL").header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"School\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DRAFT"))
                .andReturn().getResponse().getContentAsString();
        String schoolId = mapper.readTree(school).get("id").asString();
        mvc.perform(post("/api/v1/auth/organization-applications/" + schoolId + "/submit").header("Authorization", auth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"));
        mvc.perform(post("/api/v1/auth/admin/organization-applications/" + schoolId + "/review").header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"APPROVED\"}")).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/auth/admin/organization-applications/" + schoolId + "/review").header("Authorization", "Bearer " + adminToken())
                .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"APPROVED\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("APPROVED"));
        mvc.perform(put("/api/v1/auth/role-applications/PARENT").header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content(draft)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/auth/role-applications").header("Authorization", auth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void counselorMustMatchAnInvitationBeforeSubmission() throws Exception {
        String credentials = "{\"identifier\":\"counselor-onboarding\",\"identifierType\":\"USERNAME\",\"password\":\"example-password\"}";
        mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(credentials)).andExpect(status().isCreated());
        String login = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(credentials))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String auth = "Bearer " + mapper.readTree(login).get("accessToken").asString();
        String draft = "{\"firstName\":\"Nima\",\"lastName\":\"Test\",\"nationalId\":\"0012345679\",\"mobile\":\"09123456781\"}";
        String created = mvc.perform(put("/api/v1/auth/role-applications/COUNSELOR").header("Authorization", auth)
                .contentType(MediaType.APPLICATION_JSON).content(draft)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String id = mapper.readTree(created).get("id").asString();
        String base = "/api/v1/auth/role-applications/" + id;
        mvc.perform(post(base + "/otp").header("Authorization", auth)).andExpect(status().isNoContent());
        mvc.perform(post(base + "/otp/verify").header("Authorization", auth).contentType(MediaType.APPLICATION_JSON)
                .content("{\"code\":\"12345\"}")).andExpect(status().isNoContent());
        mvc.perform(post(base + "/submit").header("Authorization", auth)).andExpect(status().isConflict());
        mvc.perform(post("/api/v1/auth/admin/counselor-invitations").header("Authorization", "Bearer " + adminToken())
                .contentType(MediaType.APPLICATION_JSON).content("{\"firstName\":\"Nima\",\"lastName\":\"Test\",\"mobile\":\"09123456781\"}"))
                .andExpect(status().isNoContent());
        mvc.perform(post(base + "/submit").header("Authorization", auth)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("کلینیک موردنظر را انتخاب کنید تا درخواست برای تأیید مدیر کلینیک ارسال شود."));
    }

    private String adminToken() {
        JwtClaimsSet claims = JwtClaimsSet.builder().subject("00000000-0000-0000-0000-000000000001")
                .issuer("http://localhost:8081").audience(List.of("atlasminds")).issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300)).claim("roles", List.of("ROLE_ADMIN")).build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(SignatureAlgorithm.RS256).build(), claims)).getTokenValue();
    }
}
