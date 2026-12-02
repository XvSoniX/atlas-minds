package ir.atlasminds.monolith.modules.consulting.web.controller;

import ir.atlasminds.monolith.modules.consulting.application.dto.ClinicalReportResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.CreateReportRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.ParentReportResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.ParentReportSummaryResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.SignReportRequest;
import ir.atlasminds.monolith.modules.consulting.application.service.ClinicalReportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/consulting")
@RequiredArgsConstructor
public class ClinicalReportController {

    private final ClinicalReportService reportService;

    @PostMapping("/reports")
    @ResponseStatus(HttpStatus.CREATED)
    public ClinicalReportResponse createReport(@Valid @RequestBody CreateReportRequest request) {
        return reportService.createReport(request);
    }

    @GetMapping("/orgs/{orgId}/reports/pending")
    public List<ClinicalReportResponse> getPendingReports(@PathVariable UUID orgId) {
        return reportService.getPendingReports(orgId);
    }

    @PostMapping("/reports/{reportId}/sign")
    public ClinicalReportResponse signReport(@PathVariable UUID reportId, @RequestBody SignReportRequest request) {
        return reportService.signReport(reportId, request);
    }

    @GetMapping("/parent/reports")
    public List<ParentReportSummaryResponse> listReportsForParent() {
        return reportService.listReportsForParent();
    }

    @GetMapping("/parent/reports/{reportId}")
    public ParentReportResponse getReportForParent(@PathVariable UUID reportId) {
        return reportService.getReportForParent(reportId);
    }

    @GetMapping(value = "/export", produces = {MediaType.APPLICATION_JSON_VALUE, "text/csv"})
    public String exportReports(@RequestParam(defaultValue = "json") String format) {
        return reportService.exportReports(format);
    }
}
