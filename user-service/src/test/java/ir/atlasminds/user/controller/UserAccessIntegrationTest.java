package ir.atlasminds.user.controller;

import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.jayway.jsonpath.JsonPath;

import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class UserAccessIntegrationTest {

    private static final String ISSUER = "http://localhost:8081";
    private static final String AUDIENCE = "atlasminds";
    private static final RSAPrivateKey PRIVATE_KEY;
    private static final Path PUBLIC_KEY;

    static {
        try {
            KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
            generator.initialize(2048);
            KeyPair pair = generator.generateKeyPair();
            PRIVATE_KEY = (RSAPrivateKey) pair.getPrivate();
            PUBLIC_KEY = Files.createTempFile("user-service-jwt-", ".pem");
            String body = Base64.getMimeEncoder(64, new byte[]{'\n'})
                    .encodeToString(((RSAPublicKey) pair.getPublic()).getEncoded());
            Files.writeString(PUBLIC_KEY, "-----BEGIN PUBLIC KEY-----\n" + body + "\n-----END PUBLIC KEY-----\n");
            PUBLIC_KEY.toFile().deleteOnExit();
        } catch (Exception exception) {
            throw new ExceptionInInitializerError(exception);
        }
    }

    @DynamicPropertySource
    static void jwtProperties(DynamicPropertyRegistry registry) {
        registry.add("atlasminds.jwt.public-key-path", () -> PUBLIC_KEY.toUri().toString());
        registry.add("atlasminds.jwt.issuer", () -> ISSUER);
        registry.add("atlasminds.jwt.audience", () -> AUDIENCE);
    }

    @Autowired
    private MockMvc mockMvc;

    @Test
    void missingTokenIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/v1/users/" + UUID.randomUUID()))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.isSuccess").value(false))
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.correlationId").exists());
    }

    @Test
    void healthStaysPublic() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk());
    }

    @Test
    void wrongAudienceIsRejected() throws Exception {
        mockMvc.perform(get("/api/v1/users/by-auth-id/" + UUID.randomUUID())
                        .header("Authorization", "Bearer " + token(UUID.randomUUID(), "ROLE_USER", "other-audience")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void userCannotReadAnotherProfile() throws Exception {
        UUID userA = UUID.randomUUID();
        UUID userB = UUID.randomUUID();
        String created = mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + token(userA, "ROLE_USER", AUDIENCE))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(profileJson(userA)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        String profileId = JsonPath.read(created, "$.id");

        mockMvc.perform(get("/api/v1/users/by-auth-id/" + userA)
                        .header("Authorization", "Bearer " + token(userB, "ROLE_USER", AUDIENCE)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.isSuccess").value(false))
                .andExpect(jsonPath("$.errorCode").value("PROFILE_ACCESS_DENIED"));

        mockMvc.perform(get("/api/v1/users/" + profileId)
                        .header("Authorization", "Bearer " + token(userB, "ROLE_USER", AUDIENCE)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("PROFILE_ACCESS_DENIED"));

        mockMvc.perform(get("/api/v1/users/by-auth-id/" + userA)
                        .header("Authorization", "Bearer " + token(userA, "ROLE_USER", AUDIENCE)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authUserId").value(userA.toString()));
    }

    @Test
    void mismatchedAuthUserIdIsRejected() throws Exception {
        UUID userA = UUID.randomUUID();
        UUID userB = UUID.randomUUID();
        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + token(userA, "ROLE_USER", AUDIENCE))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(profileJson(userB)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("PROFILE_ACCESS_DENIED"));
    }

    @Test
    void profileListRequiresAdmin() throws Exception {
        UUID userA = UUID.randomUUID();
        mockMvc.perform(get("/api/v1/users")
                        .header("Authorization", "Bearer " + token(userA, "ROLE_USER", AUDIENCE)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/users")
                        .header("Authorization", "Bearer " + token(UUID.randomUUID(), "ROLE_ADMIN", AUDIENCE)))
                .andExpect(status().isOk());
    }

    @Test
    void ageOutsideRangeStaysUnprocessable() throws Exception {
        UUID userA = UUID.randomUUID();
        String body = """
                {"authUserId":"%s","firstName":"Sara","lastName":"Ahmadi","dateOfBirth":"2021-01-01"}
                """.formatted(userA);
        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + token(userA, "ROLE_USER", AUDIENCE))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.isSuccess").value(false))
                .andExpect(jsonPath("$.errorCode").value("AGE_OUT_OF_RANGE"))
                .andExpect(jsonPath("$.correlationId").exists());
    }

    private static String profileJson(UUID authUserId) {
        return """
                {"authUserId":"%s","firstName":"Sara","lastName":"Ahmadi","dateOfBirth":"2015-01-01"}
                """.formatted(authUserId);
    }

    private static String token(UUID subject, String role, String audience) throws Exception {
        JWTClaimsSet claims = new JWTClaimsSet.Builder()
                .subject(subject.toString())
                .issuer(ISSUER)
                .audience(audience)
                .issueTime(new Date())
                .expirationTime(Date.from(Instant.now().plus(10, ChronoUnit.MINUTES)))
                .claim("roles", List.of(role))
                .build();
        SignedJWT jwt = new SignedJWT(
                new JWSHeader.Builder(JWSAlgorithm.RS256).type(JOSEObjectType.JWT).build(),
                claims
        );
        jwt.sign(new RSASSASigner(PRIVATE_KEY));
        return jwt.serialize();
    }
}
