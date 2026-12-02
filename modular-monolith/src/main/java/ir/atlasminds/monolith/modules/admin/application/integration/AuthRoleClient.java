package ir.atlasminds.monolith.modules.admin.application.integration;

import ir.atlasminds.monolith.modules.admin.application.dto.role.RoleResponse;
import ir.atlasminds.monolith.modules.admin.application.dto.role.UserRolesResponse;
import ir.atlasminds.monolith.modules.auth.api.RoleAdministration;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.context.MessageSource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
public class AuthRoleClient {
    private final RoleAdministration roles;
    private final MessageSource messages;
    public AuthRoleClient(RoleAdministration roles, MessageSource messages) { this.roles = roles; this.messages = messages; }
    public List<RoleResponse> listRoles(DownstreamCaller caller) {
        return invoke(caller, () -> roles.listRoles().stream().map(this::role).toList());
    }
    public UserRolesResponse findUserRoles(UUID id, DownstreamCaller caller) {
        return invoke(caller, () -> { var value = roles.findUserRoles(id); return new UserRolesResponse(value.userId(), value.roles()); });
    }
    public RoleResponse createRole(String name, String description, DownstreamCaller caller) {
        return invoke(caller, () -> role(roles.createRole(name, description)));
    }
    public RoleResponse updateRole(UUID id, String name, String description, DownstreamCaller caller) {
        return invoke(caller, () -> role(roles.updateRole(id, name, description)));
    }
    public void deleteRole(UUID id, DownstreamCaller caller) { invoke(caller, () -> { roles.deleteRole(id); return null; }); }
    public void assignRole(UUID userId, UUID roleId, DownstreamCaller caller) { invoke(caller, () -> { roles.assignRole(userId, roleId); return null; }); }
    public void revokeRole(UUID userId, UUID roleId, DownstreamCaller caller) { invoke(caller, () -> { roles.revokeRole(userId, roleId); return null; }); }
    private RoleResponse role(RoleAdministration.Role value) { return new RoleResponse(value.id(), value.name(), value.description()); }
    private <T> T invoke(DownstreamCaller caller, Supplier<T> operation) {
        try { return operation.get(); }
        catch (RoleAdministration.Rejected exception) {
            String code = exception.failure().name();
            Locale locale = locale(caller.acceptLanguage());
            String title = messages.getMessage("error." + code + ".title", null, "error." + code + ".title", locale);
            String detail = messages.getMessage("error." + code + ".detail", null, "error." + code + ".detail", locale);
            HttpStatus status = exception.failure() == RoleAdministration.Failure.NOT_FOUND ? HttpStatus.NOT_FOUND : HttpStatus.CONFLICT;
            String type = "http://localhost/problems/" + code.toLowerCase(Locale.ROOT).replace('_', '-');
            throw DownstreamCallException.rejected(status, type, title, detail, code, List.of());
        } catch (RuntimeException exception) {
            throw DownstreamCallException.unknown("AUTH_SERVER_ERROR");
        }
    }
    private Locale locale(String language) {
        if (language == null || language.isBlank()) return Locale.forLanguageTag("fa");
        try {
            Locale match = Locale.lookup(Locale.LanguageRange.parse(language), List.of(Locale.forLanguageTag("fa"), Locale.ENGLISH));
            return match == null ? Locale.forLanguageTag("fa") : match;
        } catch (IllegalArgumentException exception) { return Locale.forLanguageTag("fa"); }
    }
}
