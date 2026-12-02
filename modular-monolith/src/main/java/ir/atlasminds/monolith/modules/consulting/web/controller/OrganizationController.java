package ir.atlasminds.monolith.modules.consulting.web.controller;

import ir.atlasminds.monolith.modules.consulting.application.dto.CreateInviteRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.CreateOrganizationRequest;
import ir.atlasminds.monolith.modules.consulting.application.dto.InviteResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.OrganizationMemberResponse;
import ir.atlasminds.monolith.modules.consulting.application.dto.OrganizationResponse;
import ir.atlasminds.monolith.modules.consulting.application.service.OrganizationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/consulting")
@RequiredArgsConstructor
public class OrganizationController {

    private final OrganizationService organizationService;

    @PostMapping("/orgs")
    @ResponseStatus(HttpStatus.CREATED)
    public OrganizationResponse createOrganization(@Valid @RequestBody CreateOrganizationRequest request) {
        return organizationService.createOrganization(request);
    }

    @GetMapping("/orgs/{orgId}")
    public OrganizationResponse getOrganization(@PathVariable UUID orgId) {
        return organizationService.getOrganization(orgId);
    }

    @PostMapping("/orgs/{orgId}/invites")
    @ResponseStatus(HttpStatus.CREATED)
    public InviteResponse createInvite(@PathVariable UUID orgId, @Valid @RequestBody CreateInviteRequest request) {
        return organizationService.createInvite(orgId, request);
    }

    @PostMapping("/invites/{token}/accept")
    public OrganizationMemberResponse acceptInvite(@PathVariable String token) {
        return organizationService.acceptInvite(token);
    }

    @GetMapping("/orgs/{orgId}/members")
    public List<OrganizationMemberResponse> getMembers(@PathVariable UUID orgId) {
        return organizationService.getMembers(orgId);
    }
}
