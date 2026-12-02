package ir.atlasminds.monolith.modules.consulting.web.controller;

import ir.atlasminds.monolith.modules.consulting.domain.enums.MemberRole;
import ir.atlasminds.monolith.modules.consulting.domain.enums.OrganizationStatus;
import ir.atlasminds.monolith.modules.consulting.domain.enums.OrganizationType;
import ir.atlasminds.monolith.modules.consulting.application.dto.CreateInviteRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.CreateOrganizationRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.InviteResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.OrganizationMemberResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.OrganizationResponse;
import ir.atlasminds.monolith.modules.consulting.application.exception.ConsultingExceptionHandler;
import ir.atlasminds.monolith.modules.consulting.application.service.OrganizationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class OrganizationControllerTest {

    @Mock
    private OrganizationService organizationService;

    private MockMvc mockMvc;
    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new OrganizationController(organizationService))
                .setControllerAdvice(new ConsultingExceptionHandler())
                .build();
    }

    @Test
    void createOrganizationReturns201Created() throws Exception {
        UUID orgId = UUID.randomUUID();
        CreateOrganizationRequest request = new CreateOrganizationRequest("Alborz Clinic", OrganizationType.CLINIC, OrganizationStatus.ACTIVE, 50);
        OrganizationResponse response = new OrganizationResponse(orgId, "Alborz Clinic", OrganizationType.CLINIC, OrganizationStatus.ACTIVE, 50, Instant.now());

        when(organizationService.createOrganization(any())).thenReturn(response);

        mockMvc.perform(post("/api/v1/consulting/orgs")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(orgId.toString()))
                .andExpect(jsonPath("$.name").value("Alborz Clinic"))
                .andExpect(jsonPath("$.quotaLimit").value(50));
    }

    @Test
    void createOrganizationValidationFailureReturnsRfc9457ProblemDetail() throws Exception {
        CreateOrganizationRequest invalidRequest = new CreateOrganizationRequest("", OrganizationType.CLINIC, OrganizationStatus.ACTIVE, 50);

        mockMvc.perform(post("/api/v1/consulting/orgs")
                        .header("X-Correlation-ID", "corr-test-123")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsString(invalidRequest)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.isSuccess").value(false))
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.correlationId").value("corr-test-123"))
                .andExpect(jsonPath("$.errors.name").exists());
    }

    @Test
    void createInviteReturns201Created() throws Exception {
        UUID orgId = UUID.randomUUID();
        CreateInviteRequest request = new CreateInviteRequest(MemberRole.CLINICIAN, "Lead Clinician", 14);
        InviteResponse response = new InviteResponse(UUID.randomUUID(), orgId, MemberRole.CLINICIAN, "Lead Clinician", Instant.now().plusSeconds(86400), "inv-token-xyz", Instant.now());

        when(organizationService.createInvite(eq(orgId), any())).thenReturn(response);

        mockMvc.perform(post("/api/v1/consulting/orgs/{orgId}/invites", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.inviteToken").value("inv-token-xyz"))
                .andExpect(jsonPath("$.targetRole").value("CLINICIAN"));
    }

    @Test
    void acceptInviteReturns200Ok() throws Exception {
        UUID memberId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        OrganizationMemberResponse response = new OrganizationMemberResponse(memberId, orgId, userId, MemberRole.CLINICIAN, true, Instant.now());

        when(organizationService.acceptInvite("valid-token")).thenReturn(response);

        mockMvc.perform(post("/api/v1/consulting/invites/{token}/accept", "valid-token"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(memberId.toString()))
                .andExpect(jsonPath("$.role").value("CLINICIAN"));
    }
}
