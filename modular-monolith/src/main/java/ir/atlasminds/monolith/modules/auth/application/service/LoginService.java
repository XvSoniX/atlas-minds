package ir.atlasminds.monolith.modules.auth.application.service;

import ir.atlasminds.monolith.modules.auth.application.dto.LoginRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.LoginResponseDTO;

public interface LoginService {

    /**
     * Authenticates the identifier and issues a new access token and refresh token.
     * Unknown identifiers, bad passwords, and accounts that cannot sign in all fail the same way.
     */
    LoginResponseDTO login(LoginRequestDTO request);

    void requestLoginOtp(String mobile);

    LoginResponseDTO loginWithOtp(String mobile, String code);
}
