package ir.atlasminds.monolith.modules.auth.api;

import java.util.List;
import java.util.UUID;

public interface RoleAdministration {
    record Role(UUID id, String name, String description) { }
    record UserRoles(UUID userId, List<String> roles) { }
    enum Failure { NOT_FOUND, ROLE_CONFLICT, ROLE_ASSIGNMENT_CONFLICT, ROLE_IN_USE, LAST_ADMIN }
    final class Rejected extends RuntimeException {
        private final Failure failure;
        public Rejected(Failure failure, Throwable cause) { super(failure.name(), cause); this.failure = failure; }
        public Failure failure() { return failure; }
    }

    List<Role> listRoles();
    UserRoles findUserRoles(UUID userId);
    Role createRole(String name, String description);
    Role updateRole(UUID roleId, String name, String description);
    void deleteRole(UUID roleId);
    void assignRole(UUID userId, UUID roleId);
    void revokeRole(UUID userId, UUID roleId);
}
