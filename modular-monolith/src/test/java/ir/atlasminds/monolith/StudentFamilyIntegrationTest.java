package ir.atlasminds.monolith;

import ir.atlasminds.monolith.modules.auth.domain.enums.BusinessRole;
import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import ir.atlasminds.monolith.modules.auth.persistence.entity.*;
import ir.atlasminds.monolith.modules.auth.persistence.repository.*;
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
class StudentFamilyIntegrationTest extends IsolatedAuthTest {
    @Autowired MockMvc mvc;
    @Autowired JwtEncoder encoder;
    @Autowired JsonMapper mapper;
    @Autowired RoleRepository roleRepository;
    @Autowired RoleApplicationRepository applications;
    @Autowired OrganizationApplicationRepository organizations;

    @Test void verifiesParentsAndTransfersOnlyAfterBothSchoolsAgree() throws Exception {
        if (roleRepository.findByName("ROLE_USER").isEmpty()) roleRepository.saveAndFlush(RoleEntity.create("ROLE_USER", "base", Instant.now()));
        UUID managerOne = register("school-phase3-one"), managerTwo = register("school-phase3-two");
        UUID parentOne = register("parent-phase3-one"), parentTwo = register("parent-phase3-two"), parentThree = register("parent-phase3-three");
        UUID admin = register("admin-phase3-recovery");
        approved(managerOne, BusinessRole.SCHOOL_MANAGER, null); approved(managerTwo, BusinessRole.SCHOOL_MANAGER, null);
        approved(parentOne, BusinessRole.PARENT, "09123456781"); approved(parentTwo, BusinessRole.PARENT, "09123456782");
        approved(parentThree, BusinessRole.PARENT, "09123456781");
        UUID schoolOne = school(managerOne, "First"), schoolTwo = school(managerTwo, "Second");
        String schoolAuth = token(managerOne, "ROLE_SCHOOL_MANAGER"), destinationAuth = token(managerTwo, "ROLE_SCHOOL_MANAGER");
        String parentAuth = token(parentOne, "ROLE_PARENT"), otherAuth = token(parentTwo, "ROLE_PARENT"), thirdAuth = token(parentThree, "ROLE_PARENT");
        String adminAuth = token(admin, "ROLE_ADMIN");
        mvc.perform(get("/api/v1/auth/schools/" + schoolOne + "/students").header("Authorization", adminAuth)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/auth/schools/" + schoolOne + "/students").header("Authorization", destinationAuth)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/auth/admin/parents/" + parentOne + "/children").header("Authorization", adminAuth)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/auth/admin/parents/" + parentOne + "/children").header("Authorization", parentAuth)).andExpect(status().isForbidden());
        String student = mvc.perform(post("/api/v1/auth/schools/" + schoolOne + "/students").header("Authorization", schoolAuth)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"firstName\":\"Ali\",\"lastName\":\"Test\",\"nationalId\":\"0012345679\",\"parentMobileOne\":\"09123456781\",\"parentMobileTwo\":\"09123456782\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String studentId = mapper.readTree(student).get("id").asString();
        mvc.perform(get("/api/v1/auth/schools/" + schoolOne + "/students/" + studentId).header("Authorization", schoolAuth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.parentMobileOne").value("09123456781"));
        mvc.perform(get("/api/v1/auth/schools/" + schoolOne + "/students/" + studentId).header("Authorization", destinationAuth))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/auth/schools/" + schoolOne + "/destinations").header("Authorization", schoolAuth))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(schoolTwo.toString()));
        mvc.perform(get("/api/v1/auth/schools/" + schoolOne + "/destinations").header("Authorization", parentAuth))
                .andExpect(status().isForbidden());
        String child = "{\"firstName\":\"Ali\",\"lastName\":\"Test\",\"nationalId\":\"0012345679\",\"birthDateJalali\":\"1394/01/01\"}";
        mvc.perform(post("/api/v1/auth/children").header("Authorization", parentAuth).contentType(MediaType.APPLICATION_JSON)
                .content(child.replace("1394/01/01", "1404/01/01"))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/v1/auth/children").header("Authorization", parentAuth).contentType(MediaType.APPLICATION_JSON)
                .content(child.replace("1394/01/01", "1380/01/01"))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/v1/auth/children").header("Authorization", parentAuth).contentType(MediaType.APPLICATION_JSON)
                .content(child.replace("1394/01/01", "1402/12/30"))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/v1/auth/children").header("Authorization", otherAuth).contentType(MediaType.APPLICATION_JSON)
                .content(child.replace("Ali", "Unknown"))).andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/auth/children").header("Authorization", parentAuth).contentType(MediaType.APPLICATION_JSON).content(child))
                .andExpect(status().isOk()).andExpect(jsonPath("$.schoolName").value("First"));
        mvc.perform(post("/api/v1/auth/children").header("Authorization", otherAuth).contentType(MediaType.APPLICATION_JSON).content(child))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/auth/children").header("Authorization", thirdAuth).contentType(MediaType.APPLICATION_JSON).content(child))
                .andExpect(status().isConflict());
        mvc.perform(get("/api/v1/auth/children/" + studentId + "/assessment-entry").header("Authorization", otherAuth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PAYMENT_MANAGED_BY_ASSESSMENT"));
        mvc.perform(get("/api/v1/auth/children/" + studentId + "/assessment-entry").header("Authorization", thirdAuth))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/auth/children/" + studentId + "/transfers").header("Authorization", parentAuth)
                .contentType(MediaType.APPLICATION_JSON).content("{\"destinationSchoolId\":\"" + UUID.randomUUID() + "\"}"))
                .andExpect(status().isBadRequest());
        String transfer = mvc.perform(post("/api/v1/auth/children/" + studentId + "/transfers").header("Authorization", parentAuth)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"destinationSchoolId\":\"" + schoolTwo + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String transferId = mapper.readTree(transfer).get("id").asString();
        mvc.perform(get("/api/v1/auth/children/transfers").header("Authorization", otherAuth))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(transferId));
        String decision = "/api/v1/auth/school-transfers/" + transferId + "/decision";
        mvc.perform(post(decision).header("Authorization", destinationAuth).contentType(MediaType.APPLICATION_JSON).content("{\"approve\":true}"))
                .andExpect(status().isForbidden());
        mvc.perform(post(decision).header("Authorization", schoolAuth).contentType(MediaType.APPLICATION_JSON).content("{\"approve\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DESTINATION_PENDING"));
        mvc.perform(post(decision).header("Authorization", destinationAuth).contentType(MediaType.APPLICATION_JSON).content("{\"approve\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COMPLETED"));
        mvc.perform(get("/api/v1/auth/children").header("Authorization", otherAuth)).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].schoolName").value("Second"));
        String mobileChange = mvc.perform(post("/api/v1/auth/schools/" + schoolTwo + "/students/" + studentId + "/mobile-changes")
                        .header("Authorization", destinationAuth).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"oldMobile\":\"09123456781\",\"newMobile\":\"09123456786\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING")).andReturn().getResponse().getContentAsString();
        String mobileChangeId = mapper.readTree(mobileChange).get("id").asString();
        String mobileDecision = "/api/v1/auth/children/mobile-changes/" + mobileChangeId + "/decision";
        mvc.perform(post(mobileDecision).header("Authorization", otherAuth).contentType(MediaType.APPLICATION_JSON).content("{\"approve\":true}"))
                .andExpect(status().isNotFound());
        mvc.perform(post(mobileDecision).header("Authorization", parentAuth).contentType(MediaType.APPLICATION_JSON).content("{\"approve\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("APPROVED"));
        mvc.perform(post("/api/v1/auth/schools/" + schoolTwo + "/students/" + studentId + "/mobile-changes")
                        .header("Authorization", destinationAuth).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"oldMobile\":\"09123456786\",\"newMobile\":\"09123456787\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"));
        String managerTransfer = mvc.perform(post("/api/v1/auth/schools/" + schoolTwo + "/students/" + studentId + "/transfers")
                        .header("Authorization", destinationAuth).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"destinationSchoolId\":\"" + schoolOne + "\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PARENT_APPROVAL_PENDING"))
                .andReturn().getResponse().getContentAsString();
        String managerTransferId = mapper.readTree(managerTransfer).get("id").asString();
        mvc.perform(post("/api/v1/auth/children/transfers/" + managerTransferId + "/decision").header("Authorization", parentAuth)
                .contentType(MediaType.APPLICATION_JSON).content("{\"approve\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DESTINATION_PENDING"));
        mvc.perform(post("/api/v1/auth/school-transfers/" + managerTransferId + "/decision").header("Authorization", schoolAuth)
                .contentType(MediaType.APPLICATION_JSON).content("{\"approve\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COMPLETED"));
        mvc.perform(delete("/api/v1/auth/schools/" + schoolOne + "/students/" + studentId).header("Authorization", schoolAuth)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/auth/schools/" + schoolOne + "/students").header("Authorization", schoolAuth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/v1/auth/children/" + studentId + "/assessment-entry").header("Authorization", parentAuth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("INACTIVE"));
        mvc.perform(get("/api/v1/auth/children").header("Authorization", parentAuth)).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].active").value(false));
        mvc.perform(get("/api/v1/consulting/parent/reports").header("Authorization", schoolAuth)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/consulting/orgs/" + schoolTwo + "/reports/pending").header("Authorization", destinationAuth))
                .andExpect(status().isForbidden());
    }

    @Test void parentCanRegisterIndependentChildWithoutSchool() throws Exception {
        if (roleRepository.findByName("ROLE_USER").isEmpty()) roleRepository.saveAndFlush(RoleEntity.create("ROLE_USER", "base", Instant.now()));
        UUID parentId = register("parent-independent-1");
        approved(parentId, BusinessRole.PARENT, "09120001122");
        String parentAuth = token(parentId, "ROLE_PARENT");

        String created = mvc.perform(post("/api/v1/auth/children/register").header("Authorization", parentAuth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"firstName\":\"Sara\",\"lastName\":\"Azad\",\"nationalId\":\"0000000019\",\"birthDateJalali\":\"1395/04/10\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.schoolId").doesNotExist())
                .andExpect(jsonPath("$.schoolName").value("مستقل / آزاد"))
                .andExpect(jsonPath("$.active").value(true))
                .andReturn().getResponse().getContentAsString();

        String studentId = mapper.readTree(created).get("id").asString();
        mvc.perform(get("/api/v1/auth/children/" + studentId + "/assessment-entry").header("Authorization", parentAuth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.schoolId").doesNotExist())
                .andExpect(jsonPath("$.schoolName").value("مستقل / آزاد"))
                .andExpect(jsonPath("$.nationalId").value("0000000019"))
                .andExpect(jsonPath("$.parentMobile").value("09120001122"));
    }

    private UUID register(String name) throws Exception {
        String response = mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"identifier\":\"" + name + "\",\"identifierType\":\"USERNAME\",\"password\":\"example-password\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(mapper.readTree(response).get("id").asString());
    }
    private void approved(UUID id, BusinessRole role, String mobile) {
        var application = new RoleApplicationEntity(); application.setId(UUID.randomUUID()); application.setUserId(id);
        application.setRequestedRole(role); application.setStatus(RoleRequestStatus.APPROVED); application.setMobile(mobile);
        application.setMobileVerified(mobile != null); application.setCreatedAt(Instant.now()); application.setUpdatedAt(Instant.now());
        applications.saveAndFlush(application);
    }
    private UUID school(UUID manager, String name) {
        var school = new OrganizationApplicationEntity(); school.setId(UUID.randomUUID()); school.setManagerId(manager);
        school.setKind("SCHOOL"); school.setStatus(RoleRequestStatus.APPROVED); school.setName(name);
        school.setCreatedAt(Instant.now()); school.setUpdatedAt(Instant.now()); organizations.saveAndFlush(school); return school.getId();
    }
    private String token(UUID id, String role) {
        var claims = JwtClaimsSet.builder().subject(id.toString()).issuer("http://localhost:8081").audience(List.of("atlasminds"))
                .issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(300)).claim("roles", List.of(role)).build();
        return "Bearer " + encoder.encode(JwtEncoderParameters.from(JwsHeader.with(SignatureAlgorithm.RS256).build(), claims)).getTokenValue();
    }
}
