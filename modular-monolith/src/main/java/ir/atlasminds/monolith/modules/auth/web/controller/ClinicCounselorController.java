package ir.atlasminds.monolith.modules.auth.web.controller;

import ir.atlasminds.monolith.modules.auth.application.service.ClinicCounselorService;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class ClinicCounselorController {
    private final ClinicCounselorService service;
    public ClinicCounselorController(ClinicCounselorService service) { this.service = service; }
    private UUID user(Authentication auth) { return UUID.fromString(((Jwt) auth.getPrincipal()).getSubject()); }
    private boolean admin(Authentication auth) { return auth.getAuthorities().stream().anyMatch(role -> role.getAuthority().equals("ROLE_ADMIN")); }

    public record ClinicRequest(UUID clinicId) {}
    @GetMapping("/available-clinics")
    public List<ClinicCounselorService.ClinicOption> clinics() { return service.availableClinics(); }
    @PostMapping("/role-applications/{applicationId}/clinic-request")
    public ClinicCounselorService.View requestClinic(Authentication auth, @PathVariable UUID applicationId, @RequestBody ClinicRequest input) {
        return service.requestClinic(user(auth), applicationId, input.clinicId());
    }
    @PostMapping("/clinics/{clinicId}/counselors/{id}/decision")
    public ClinicCounselorService.View decide(Authentication auth, @PathVariable UUID clinicId, @PathVariable UUID id, @RequestBody Review input) {
        return service.decideRequest(user(auth), admin(auth), clinicId, id, input.approve(), input.note());
    }

    @PostMapping("/clinics/{clinicId}/counselors")
    public ClinicCounselorService.View invite(Authentication auth, @PathVariable UUID clinicId, @RequestBody ClinicCounselorService.Invitation input) {
        return service.invite(user(auth), admin(auth), clinicId, input);
    }
    @GetMapping("/clinics/{clinicId}/counselors")
    public List<ClinicCounselorService.View> list(Authentication auth, @PathVariable UUID clinicId) {
        return service.list(user(auth), admin(auth), clinicId);
    }
    @PutMapping("/clinics/{clinicId}/counselors/{id}")
    public ClinicCounselorService.View update(Authentication auth, @PathVariable UUID clinicId, @PathVariable UUID id, @RequestBody ClinicCounselorService.Invitation input) {
        return service.update(user(auth), admin(auth), clinicId, id, input);
    }
    @GetMapping("/clinic-memberships/active")
    public java.util.Map<String, Boolean> active(Authentication auth) { return java.util.Map.of("active", service.hasActiveMembership(user(auth))); }
    @DeleteMapping("/clinics/{clinicId}/counselors/{id}")
    public ClinicCounselorService.View terminate(Authentication auth, @PathVariable UUID clinicId, @PathVariable UUID id) {
        return service.terminate(user(auth), admin(auth), clinicId, id);
    }
    @GetMapping("/admin/clinic-counselors")
    public List<ClinicCounselorService.View> pending() { return service.pending(); }
    @GetMapping("/clinic-memberships")
    public List<ClinicCounselorService.View> mine(Authentication auth) { return service.mine(user(auth)); }
    public record Review(boolean approve, String note) {}
    @PostMapping("/admin/clinic-counselors/{id}/review")
    public ClinicCounselorService.View review(Authentication auth, @PathVariable UUID id, @RequestBody Review input) {
        return service.review(user(auth), id, input.approve(), input.note());
    }
}
