package ir.atlasminds.monolith.modules.auth.web.controller;

import ir.atlasminds.monolith.modules.auth.application.service.StudentFamilyService;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class StudentFamilyController {
    private final StudentFamilyService service;
    public StudentFamilyController(StudentFamilyService service) { this.service = service; }
    private UUID user(Jwt jwt) { return UUID.fromString(jwt.getSubject()); }

    @PostMapping("/schools/{schoolId}/students")
    public StudentFamilyService.StudentView register(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID schoolId,
                                                     @RequestBody StudentFamilyService.Registration request) {
        return service.register(user(jwt), schoolId, request);
    }
    @GetMapping("/schools/{schoolId}/students")
    public List<StudentFamilyService.StudentView> schoolStudents(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID schoolId) {
        return service.schoolStudents(user(jwt), schoolId);
    }
    @GetMapping("/schools/{schoolId}/students/{studentId}")
    public StudentFamilyService.Registration schoolStudentDetails(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID schoolId, @PathVariable UUID studentId) {
        return service.schoolStudentDetails(user(jwt), schoolId, studentId);
    }
    @GetMapping("/schools/{schoolId}/destinations")
    public List<StudentFamilyService.SchoolView> schoolDestinations(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID schoolId) {
        return service.schoolDestinations(user(jwt), schoolId);
    }
    @PutMapping("/schools/{schoolId}/students/{studentId}")
    public StudentFamilyService.StudentView update(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID schoolId, @PathVariable UUID studentId,
                                                    @RequestBody StudentFamilyService.Registration request) {
        return service.updateStudent(user(jwt), schoolId, studentId, request);
    }
    @DeleteMapping("/schools/{schoolId}/students/{studentId}")
    public void deactivate(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID schoolId, @PathVariable UUID studentId) {
        service.deactivate(user(jwt), schoolId, studentId);
    }
    public record MobileChange(String oldMobile, String newMobile) {}
    @PostMapping("/schools/{schoolId}/students/{studentId}/mobile-changes")
    public Object changeMobile(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID schoolId, @PathVariable UUID studentId, @RequestBody MobileChange request) {
        var change = service.changeMobile(user(jwt), schoolId, studentId, request.oldMobile(), request.newMobile());
        return change == null ? java.util.Map.of("status", "APPLIED") : change;
    }
    @GetMapping("/children/mobile-changes")
    public Object mobileChanges(@AuthenticationPrincipal Jwt jwt) { return service.parentMobileChanges(user(jwt)); }
    @PostMapping("/children/mobile-changes/{id}/decision")
    public Object mobileDecision(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody Decision decision) {
        return service.decideMobileChange(user(jwt), id, decision.approve());
    }
    @PostMapping("/children")
    public StudentFamilyService.StudentView link(@AuthenticationPrincipal Jwt jwt, @RequestBody StudentFamilyService.Link request) {
        return service.link(user(jwt), request);
    }
    @PostMapping("/children/register")
    public StudentFamilyService.StudentView registerIndependent(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody StudentFamilyService.ParentStudentRegistration request
    ) {
        return service.registerByParent(user(jwt), request);
    }
    @GetMapping("/children")
    public List<StudentFamilyService.StudentView> children(@AuthenticationPrincipal Jwt jwt) { return service.children(user(jwt)); }
    @GetMapping("/admin/parents/{parentId}/children")
    public List<StudentFamilyService.StudentView> adminChildren(@PathVariable UUID parentId) { return service.children(parentId); }
    @PostMapping("/admin/parents/{parentId}/children")
    public StudentFamilyService.StudentView adminLink(@PathVariable UUID parentId, @RequestBody StudentFamilyService.Link request) {
        return service.link(parentId, request);
    }
    @PostMapping("/admin/parents/{parentId}/children/register")
    public StudentFamilyService.StudentView adminRegisterIndependent(
            @PathVariable UUID parentId,
            @RequestBody StudentFamilyService.ParentStudentRegistration request
    ) {
        return service.registerByParent(parentId, request);
    }
    @GetMapping("/admin/parents/{parentId}/children/{studentId}/assessment-entry")
    public StudentFamilyService.AssessmentEntry adminAssessmentEntry(@PathVariable UUID parentId, @PathVariable UUID studentId) {
        return service.assessmentEntry(parentId, studentId);
    }
    @PostMapping("/admin/parents/{parentId}/children/{studentId}/transfers")
    public StudentFamilyService.TransferView adminTransfer(@PathVariable UUID parentId, @PathVariable UUID studentId, @RequestBody TransferRequest request) {
        return service.requestTransfer(parentId, studentId, request.destinationSchoolId());
    }
    @GetMapping("/admin/parents/{parentId}/transfers")
    public List<StudentFamilyService.TransferView> adminParentTransfers(@PathVariable UUID parentId) { return service.parentTransfers(parentId); }
    @GetMapping("/admin/parents/{parentId}/mobile-changes")
    public Object adminMobileChanges(@PathVariable UUID parentId) { return service.parentMobileChanges(parentId); }
    @PostMapping("/admin/parents/{parentId}/transfers/{id}/decision")
    public StudentFamilyService.TransferView adminParentDecision(@PathVariable UUID parentId, @PathVariable UUID id, @RequestBody Decision request) {
        return service.parentDecision(parentId, id, request.approve(), request.note());
    }
    @PostMapping("/admin/parents/{parentId}/mobile-changes/{id}/decision")
    public Object adminMobileDecision(@PathVariable UUID parentId, @PathVariable UUID id, @RequestBody Decision decision) {
        return service.decideMobileChange(parentId, id, decision.approve());
    }
    @GetMapping("/schools")
    public List<StudentFamilyService.SchoolView> schools(@AuthenticationPrincipal Jwt jwt) { return service.schools(user(jwt)); }
    @GetMapping("/children/{studentId}/assessment-entry")
    public StudentFamilyService.AssessmentEntry assessmentEntry(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID studentId) {
        return service.assessmentEntry(user(jwt), studentId);
    }
    public record TransferRequest(UUID destinationSchoolId) {}
    @PostMapping("/children/{studentId}/transfers")
    public StudentFamilyService.TransferView transfer(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID studentId, @RequestBody TransferRequest request) {
        return service.requestTransfer(user(jwt), studentId, request.destinationSchoolId());
    }
    @PostMapping("/schools/{schoolId}/students/{studentId}/transfers")
    public StudentFamilyService.TransferView managerTransfer(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID schoolId, @PathVariable UUID studentId, @RequestBody TransferRequest request) {
        return service.managerTransfer(user(jwt), schoolId, studentId, request.destinationSchoolId());
    }
    @PostMapping("/children/transfers/{id}/decision")
    public StudentFamilyService.TransferView parentDecision(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody Decision request) {
        return service.parentDecision(user(jwt), id, request.approve(), request.note());
    }
    @GetMapping("/children/transfers")
    public List<StudentFamilyService.TransferView> parentTransfers(@AuthenticationPrincipal Jwt jwt) { return service.parentTransfers(user(jwt)); }
    @GetMapping("/schools/{schoolId}/transfers")
    public List<StudentFamilyService.TransferView> schoolTransfers(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID schoolId) {
        return service.schoolTransfers(user(jwt), schoolId);
    }
    public record Decision(boolean approve, String note) {}
    @PostMapping("/school-transfers/{id}/decision")
    public StudentFamilyService.TransferView decision(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody Decision decision) {
        return service.advance(user(jwt), id, decision.approve(), decision.note());
    }
}
