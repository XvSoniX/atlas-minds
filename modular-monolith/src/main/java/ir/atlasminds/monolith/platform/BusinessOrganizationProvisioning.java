package ir.atlasminds.monolith.platform;

import java.util.UUID;

public interface BusinessOrganizationProvisioning {
    void ensureOrganization(UUID id, String name, String kind, UUID manager);
    void ensureCounselor(UUID clinicId, UUID counselorId);
    void removeCounselor(UUID clinicId, UUID counselorId);
    boolean isProjected(UUID id);
}
