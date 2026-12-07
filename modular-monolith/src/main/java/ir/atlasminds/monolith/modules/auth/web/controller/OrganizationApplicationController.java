package ir.atlasminds.monolith.modules.auth.web.controller;

import ir.atlasminds.monolith.modules.auth.application.service.OrganizationApplicationService;
import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/auth")
public class OrganizationApplicationController {
    private final OrganizationApplicationService service;
    public OrganizationApplicationController(OrganizationApplicationService service) { this.service = service; }

    @PostMapping("/organization-applications/{kind}")
    public OrganizationApplicationService.View create(@AuthenticationPrincipal Jwt jwt, @PathVariable OrganizationApplicationService.Kind kind,
                                                       @RequestBody OrganizationApplicationService.Draft draft) {
        return service.create(UUID.fromString(jwt.getSubject()), kind, draft);
    }
    @GetMapping("/organization-applications")
    public List<OrganizationApplicationService.View> mine(@AuthenticationPrincipal Jwt jwt) {
        return service.mine(UUID.fromString(jwt.getSubject()));
    }
    @PutMapping("/organization-applications/{id}")
    public OrganizationApplicationService.View edit(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                                     @RequestBody OrganizationApplicationService.Draft draft) {
        return service.edit(UUID.fromString(jwt.getSubject()), id, draft);
    }
    @PutMapping(value = "/organization-applications/{id}/document", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Void> document(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestPart("file") MultipartFile file) {
        service.document(UUID.fromString(jwt.getSubject()), id, file);
        return ResponseEntity.noContent().build();
    }
    @PostMapping("/organization-applications/{id}/submit")
    public OrganizationApplicationService.View submit(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.submit(UUID.fromString(jwt.getSubject()), id);
    }
    @GetMapping("/admin/organization-applications")
    public List<OrganizationApplicationService.View> pending() { return service.pending(); }
    @GetMapping("/admin/organization-applications/all")
    public List<OrganizationApplicationService.View> all() { return service.all(); }
    @PostMapping("/admin/organization-applications/{id}/reconcile")
    public OrganizationApplicationService.View reconcile(@PathVariable UUID id) { return service.reconcile(id); }
    public record Review(RoleRequestStatus decision, String note) {}
    @PostMapping("/admin/organization-applications/{id}/review")
    public OrganizationApplicationService.View review(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody Review review) {
        return service.review(UUID.fromString(jwt.getSubject()), id, review.decision(), review.note());
    }
    @PutMapping("/admin/organization-applications/{id}")
    public OrganizationApplicationService.View adminUpdate(@PathVariable UUID id, @RequestBody OrganizationApplicationService.Draft draft) {
        return service.adminUpdate(id, draft);
    }
    @DeleteMapping("/admin/organization-applications/{id}")
    public ResponseEntity<Void> adminDelete(@PathVariable UUID id) {
        service.adminDelete(id);
        return ResponseEntity.noContent().build();
    }
    @GetMapping("/admin/organization-applications/{id}/document")
    public ResponseEntity<byte[]> document(@PathVariable UUID id) {
        var document = service.reviewDocument(id);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(document.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=organization-document")
                .header("X-Content-Type-Options", "nosniff").body(document.data());
    }
}
