package ir.atlasminds.monolith.modules.consulting.web.controller;

import ir.atlasminds.monolith.modules.consulting.application.dto.ConsentRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.ConsentResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.CreateExamineeRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.ExamineeResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.FamilyContextRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.FamilyContextResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.OrganizationMemberResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.SessionQualityRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.SessionQualityResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.StudentExamineeResponse;
import ir.atlasminds.monolith.modules.consulting.application.service.ExamineeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/consulting")
@RequiredArgsConstructor
public class ExamineeController {

    private final ExamineeService examineeService;

    @GetMapping("/me/memberships")
    public List<OrganizationMemberResponse> myMemberships() {
        return examineeService.listMyMemberships();
    }

    @GetMapping("/me/examinee")
    public StudentExamineeResponse myExaminee() {
        return examineeService.getMyExaminee();
    }

    @PostMapping("/orgs/{orgId}/examinees")
    @ResponseStatus(HttpStatus.CREATED)
    public ExamineeResponse createExaminee(@PathVariable UUID orgId, @Valid @RequestBody CreateExamineeRequest request) {
        return examineeService.createExaminee(orgId, request);
    }

    @GetMapping("/orgs/{orgId}/examinees")
    public List<ExamineeResponse> listExaminees(@PathVariable UUID orgId) {
        return examineeService.listExaminees(orgId);
    }

    @GetMapping("/examinees/{id}")
    public ExamineeResponse getExaminee(@PathVariable UUID id) {
        return examineeService.getExaminee(id);
    }

    @PostMapping("/examinees/{id}/consents")
    @ResponseStatus(HttpStatus.CREATED)
    public ConsentResponse recordConsent(@PathVariable UUID id, @Valid @RequestBody ConsentRequest request) {
        return examineeService.recordConsent(id, request);
    }

    @PutMapping("/sessions/{sessionId}/family-context")
    public FamilyContextResponse saveFamilyContext(
            @PathVariable UUID sessionId,
            @Valid @RequestBody FamilyContextRequest request
    ) {
        return examineeService.saveFamilyContext(sessionId, request);
    }

    @PostMapping("/sessions/{sessionId}/quality")
    @ResponseStatus(HttpStatus.CREATED)
    public SessionQualityResponse recordSessionQuality(
            @PathVariable UUID sessionId,
            @Valid @RequestBody SessionQualityRequest request
    ) {
        return examineeService.recordSessionQuality(sessionId, request);
    }
}
