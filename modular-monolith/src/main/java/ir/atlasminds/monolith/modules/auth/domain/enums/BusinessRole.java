package ir.atlasminds.monolith.modules.auth.domain.enums;

public enum BusinessRole {
    SCHOOL_MANAGER, CLINIC_MANAGER, COUNSELOR, PARENT;

    public String authority() {
        return "ROLE_" + name();
    }
}
