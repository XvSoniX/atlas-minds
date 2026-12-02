package ir.atlasminds.monolith.modules.auth.application.service;

import ir.atlasminds.monolith.modules.auth.api.RoleAdministration;
import ir.atlasminds.monolith.modules.auth.application.dto.AssignRoleRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.CreateRoleRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.RoleResponseDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.UpdateRoleRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.exception.DuplicateRoleAssignmentException;
import ir.atlasminds.monolith.modules.auth.application.exception.DuplicateRoleException;
import ir.atlasminds.monolith.modules.auth.application.exception.LastAdminException;
import ir.atlasminds.monolith.modules.auth.application.exception.RoleInUseException;
import ir.atlasminds.monolith.modules.auth.application.exception.RoleNotFoundException;
import ir.atlasminds.monolith.modules.auth.application.exception.UserNotFoundException;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.stereotype.Service;

@Service
public class RoleAdministrationAdapter implements RoleAdministration {
    private final RoleService roles;
    public RoleAdministrationAdapter(RoleService roles) { this.roles = roles; }
    public List<Role> listRoles() { return invoke(() -> roles.findAll().stream().map(this::role).toList()); }
    public UserRoles findUserRoles(UUID userId) {
        return invoke(() -> { var result = roles.findUserRoles(userId); return new UserRoles(result.userId(), result.roles()); });
    }
    public Role createRole(String name, String description) {
        return invoke(() -> role(roles.create(new CreateRoleRequestDTO(name, description))));
    }
    public Role updateRole(UUID id, String name, String description) {
        return invoke(() -> role(roles.update(id, new UpdateRoleRequestDTO(name, description))));
    }
    public void deleteRole(UUID id) { invoke(() -> { roles.delete(id); return null; }); }
    public void assignRole(UUID userId, UUID roleId) { invoke(() -> { roles.assign(userId, new AssignRoleRequestDTO(roleId)); return null; }); }
    public void revokeRole(UUID userId, UUID roleId) { invoke(() -> { roles.revoke(userId, roleId); return null; }); }
    private Role role(RoleResponseDTO value) { return new Role(value.id(), value.name(), value.description()); }
    private <T> T invoke(Supplier<T> operation) {
        try { return operation.get(); }
        catch (RoleNotFoundException | UserNotFoundException exception) { throw new Rejected(Failure.NOT_FOUND, exception); }
        catch (DuplicateRoleException exception) { throw new Rejected(Failure.ROLE_CONFLICT, exception); }
        catch (DuplicateRoleAssignmentException exception) { throw new Rejected(Failure.ROLE_ASSIGNMENT_CONFLICT, exception); }
        catch (RoleInUseException exception) { throw new Rejected(Failure.ROLE_IN_USE, exception); }
        catch (LastAdminException exception) { throw new Rejected(Failure.LAST_ADMIN, exception); }
    }
}
