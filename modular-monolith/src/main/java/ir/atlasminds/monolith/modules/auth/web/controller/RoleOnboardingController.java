package ir.atlasminds.monolith.modules.auth.web.controller;

import ir.atlasminds.monolith.modules.auth.application.service.RoleOnboardingService;
import ir.atlasminds.monolith.modules.auth.domain.enums.BusinessRole;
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
public class RoleOnboardingController {
    private final RoleOnboardingService onboarding;

    public RoleOnboardingController(RoleOnboardingService onboarding) { this.onboarding = onboarding; }

    @GetMapping("/role-applications")
    public List<RoleOnboardingService.View> mine(@AuthenticationPrincipal Jwt jwt) {
        return onboarding.mine(UUID.fromString(jwt.getSubject()));
    }

    @PutMapping("/role-applications/{role}")
    public RoleOnboardingService.View draft(@AuthenticationPrincipal Jwt jwt, @PathVariable BusinessRole role,
                                             @RequestBody RoleOnboardingService.Draft draft) {
        return onboarding.saveDraft(UUID.fromString(jwt.getSubject()), role, draft);
    }

    @PutMapping(value = "/role-applications/{id}/document", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Void> document(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestPart("file") MultipartFile file) {
        onboarding.document(UUID.fromString(jwt.getSubject()), id, file);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/role-applications/{id}/otp")
    public ResponseEntity<Void> sendOtp(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        onboarding.sendOtp(UUID.fromString(jwt.getSubject()), id);
        return ResponseEntity.noContent().build();
    }

    public record OtpCode(String code) {}
    @PostMapping("/role-applications/{id}/otp/verify")
    public ResponseEntity<Void> verifyOtp(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody OtpCode code) {
        onboarding.verifyOtp(UUID.fromString(jwt.getSubject()), id, code.code());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/role-applications/{id}/submit")
    public RoleOnboardingService.View submit(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return onboarding.submit(UUID.fromString(jwt.getSubject()), id);
    }

    @GetMapping("/role-applications/registered-mobile")
    public java.util.Map<String, String> registeredMobile(@AuthenticationPrincipal Jwt jwt) {
        return java.util.Collections.singletonMap("mobile", onboarding.registeredMobile(UUID.fromString(jwt.getSubject())));
    }

    @GetMapping("/admin/role-applications")
    public List<RoleOnboardingService.View> pending() { return onboarding.pending(); }

    @GetMapping("/admin/role-applications/all")
    public List<RoleOnboardingService.View> all() { return onboarding.all(); }

    @PostMapping("/admin/counselor-invitations")
    public ResponseEntity<Void> invite(@AuthenticationPrincipal Jwt jwt, @RequestBody RoleOnboardingService.Invitation invitation) {
        onboarding.inviteCounselor(UUID.fromString(jwt.getSubject()), invitation);
        return ResponseEntity.noContent().build();
    }

    public record Review(RoleRequestStatus decision, String note) {}
    @PostMapping("/admin/role-applications/{id}/review")
    public RoleOnboardingService.View review(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @RequestBody Review review) {
        return onboarding.review(UUID.fromString(jwt.getSubject()), id, review.decision(), review.note());
    }

    @PutMapping("/admin/role-applications/{id}")
    public RoleOnboardingService.View adminUpdate(@PathVariable UUID id, @RequestBody RoleOnboardingService.Draft draft) {
        return onboarding.adminUpdate(id, draft);
    }

    @DeleteMapping("/admin/role-applications/{id}")
    public ResponseEntity<Void> adminDelete(@PathVariable UUID id) {
        onboarding.adminDelete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/admin/role-applications/{id}/document")
    public ResponseEntity<byte[]> reviewDocument(@PathVariable UUID id) {
        RoleOnboardingService.Document document = onboarding.reviewDocument(id);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(document.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=identity-document")
                .header("X-Content-Type-Options", "nosniff").body(document.data());
    }
}
