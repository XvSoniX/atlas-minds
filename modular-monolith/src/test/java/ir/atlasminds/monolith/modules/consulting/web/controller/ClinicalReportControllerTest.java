package ir.atlasminds.monolith.modules.consulting.web.controller;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ClinicalReport;
import ir.atlasminds.monolith.modules.consulting.domain.enums.ReportStatus;
import ir.atlasminds.monolith.modules.consulting.application.dto.ClinicalReportResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.CreateReportRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.ParentReportResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.SignReportRequest;
import ir.atlasminds.monolith.modules.consulting.application.exception.ConsultingExceptionHandler;
import ir.atlasminds.monolith.modules.consulting.application.exception.ReportAccessDeniedException;
import ir.atlasminds.monolith.modules.consulting.application.exception.ReportNotSignedException;
import ir.atlasminds.monolith.modules.consulting.application.service.ClinicalReportService;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class ClinicalReportControllerTest {

    @Mock
    private ClinicalReportService reportService;

    private MockMvc mockMvc;
    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new ClinicalReportController(reportService))
                .setControllerAdvice(new ConsultingExceptionHandler())
                .build();
    }

    @Test
    void createReportReturns201Created() throws Exception {
        UUID reportId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        UUID examineeId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();

        CreateReportRequest request = new CreateReportRequest(orgId, examineeId, sessionId, "{}", ReportStatus.DRAFT_REVIEW_REQUIRED);
        ClinicalReport report = new ClinicalReport(orgId, examineeId, sessionId, "{}", ReportStatus.DRAFT_REVIEW_REQUIRED);
        report.setId(reportId);
        ClinicalReportResponse response = ClinicalReportResponse.from(report);

        when(reportService.createReport(any())).thenReturn(response);

        mockMvc.perform(post("/api/v1/consulting/reports")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(reportId.toString()))
                .andExpect(jsonPath("$.status").value("DRAFT_REVIEW_REQUIRED"));
    }

    @Test
    void signReportReturns200Ok() throws Exception {
        UUID reportId = UUID.randomUUID();
        SignReportRequest request = new SignReportRequest("Approved notes", "Clinical narrative");
        ClinicalReport report = new ClinicalReport(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), "{}", ReportStatus.SIGNED_BY_CLINICIAN);
        report.setId(reportId);
        report.setClinicianNotes("Approved notes");
        report.setEditedNarrative("Clinical narrative");
        report.setSignedByUserId(UUID.randomUUID());
        report.setSignedAt(Instant.now());
        ClinicalReportResponse response = ClinicalReportResponse.from(report);

        when(reportService.signReport(eq(reportId), any())).thenReturn(response);

        mockMvc.perform(post("/api/v1/consulting/reports/{reportId}/sign", reportId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SIGNED_BY_CLINICIAN"));
    }

    @Test
    void getParentReportReturns200Ok() throws Exception {
        UUID reportId = UUID.randomUUID();
        ParentReportResponse response = new ParentReportResponse(reportId, UUID.randomUUID(), UUID.randomUUID(), "Finalized narrative", "Clinician notes", Instant.now(), "SIGNED_BY_CLINICIAN", "INTERPRETABLE");

        when(reportService.getReportForParent(reportId)).thenReturn(response);

        mockMvc.perform(get("/api/v1/consulting/parent/reports/{reportId}", reportId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(reportId.toString()))
                .andExpect(jsonPath("$.narrative").value("Finalized narrative"));
    }

    @Test
    void unsignedParentReportReturns409() throws Exception {
        UUID reportId = UUID.randomUUID();
        when(reportService.getReportForParent(reportId))
                .thenThrow(new ReportNotSignedException("Report is not yet signed and finalized by clinician"));

        mockMvc.perform(get("/api/v1/consulting/parent/reports/{reportId}", reportId))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.isSuccess").value(false))
                .andExpect(jsonPath("$.errorCode").value("REPORT_NOT_SIGNED"))
                .andExpect(jsonPath("$.correlationId").exists());
    }

    @Test
    void missingConsentReturns403() throws Exception {
        UUID reportId = UUID.randomUUID();
        when(reportService.getReportForParent(reportId))
                .thenThrow(new ReportAccessDeniedException("Parental consent has been revoked or is not active"));

        mockMvc.perform(get("/api/v1/consulting/parent/reports/{reportId}", reportId))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("REPORT_ACCESS_DENIED"));
    }

    @Test
    void exportReportsReturnsFormattedContent() throws Exception {
        String csvContent = "id,orgId,examineeId,assessmentSessionId,status,signedAt\n";
        when(reportService.exportReports("csv")).thenReturn(csvContent);

        mockMvc.perform(get("/api/v1/consulting/export").param("format", "csv"))
                .andExpect(status().isOk())
                .andExpect(content().string(csvContent));
    }
}
