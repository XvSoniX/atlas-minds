package ir.atlasminds.monolith.platform;

import java.util.UUID;

public interface BusinessOrganizationAccess {
    boolean exists(UUID organizationId);
    boolean hasAccess(UUID organizationId, UUID userId);
    boolean hasActiveClinicMembership(UUID userId);
}
