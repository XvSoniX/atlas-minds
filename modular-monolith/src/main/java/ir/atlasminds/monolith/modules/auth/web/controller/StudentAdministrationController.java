package ir.atlasminds.monolith.modules.auth.web.controller;

import ir.atlasminds.monolith.modules.auth.application.service.StudentFamilyService;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class StudentAdministrationController {
    private final StudentFamilyService service;
    public StudentAdministrationController(StudentFamilyService service) { this.service = service; }
    private UUID user(Jwt jwt) { return UUID.fromString(jwt.getSubject()); }

    public record DeletionReason(String reason) {}
    public record DeletionDecision(boolean approve, String note) {}
    public record ActiveUpdate(boolean active) {}

    @PostMapping("/schools/{schoolId}/students/{studentId}/deletion-requests")
    public StudentFamilyService.DeletionRequest requestDeletion(@AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID schoolId, @PathVariable UUID studentId, @RequestBody DeletionReason body) {
        return service.requestDeletion(user(jwt), schoolId, studentId, body.reason());
    }

    @GetMapping("/schools/{schoolId}/student-deletion-requests")
    public List<StudentFamilyService.DeletionRequest> schoolDeletionRequests(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID schoolId) {
        return service.schoolDeletionRequests(user(jwt), schoolId);
    }

    @GetMapping("/admin/students")
    public List<StudentFamilyService.AdminStudent> list() { return service.adminStudents(); }

    @GetMapping("/admin/students/{id}")
    public StudentFamilyService.AdminStudent get(@PathVariable UUID id) { return service.adminStudent(id); }

    @PostMapping("/admin/students")
    @ResponseStatus(HttpStatus.CREATED)
    public StudentFamilyService.AdminStudent create(@AuthenticationPrincipal Jwt jwt, @RequestParam UUID schoolId,
            @RequestBody StudentFamilyService.Registration body) { return service.adminCreate(user(jwt), schoolId, body); }

    @PutMapping("/admin/students/{id}")
    public StudentFamilyService.AdminStudent update(@PathVariable UUID id, @RequestBody StudentFamilyService.Registration body) {
        return service.adminUpdate(id, body);
    }

    @PutMapping("/admin/students/{id}/active")
    public StudentFamilyService.AdminStudent setActive(@PathVariable UUID id, @RequestBody ActiveUpdate body) {
        return service.adminSetActive(id, body.active());
    }

    @DeleteMapping("/admin/students/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        service.adminDelete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/admin/student-deletion-requests")
    public List<StudentFamilyService.DeletionRequest> deletionRequests() { return service.adminDeletionRequests(); }

    @PostMapping("/admin/student-deletion-requests/{id}/decision")
    public StudentFamilyService.DeletionRequest decide(@PathVariable UUID id, @RequestBody DeletionDecision body) {
        return service.adminDecideDeletion(id, body.approve(), body.note());
    }
}
