package ir.atlasminds.monolith.modules.auth.application.service;

public interface OtpSender {
    void send(String mobile, String code);
    void sendPasswordReset(String mobile, String code);
}
