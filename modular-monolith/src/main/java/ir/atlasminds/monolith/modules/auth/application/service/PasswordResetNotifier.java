package ir.atlasminds.monolith.modules.auth.application.service;

public interface PasswordResetNotifier {

    void notify(String email, String rawToken);
}
