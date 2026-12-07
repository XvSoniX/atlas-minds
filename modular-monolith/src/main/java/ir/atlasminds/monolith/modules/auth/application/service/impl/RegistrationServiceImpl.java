package ir.atlasminds.monolith.modules.auth.application.service.impl;

import ir.atlasminds.monolith.modules.auth.persistence.entity.CredentialEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.RoleEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.UserEntity;
import ir.atlasminds.monolith.modules.auth.persistence.entity.UserRoleEntity;
import ir.atlasminds.monolith.modules.auth.domain.enums.AccountStatusEnum;
import ir.atlasminds.monolith.modules.auth.domain.enums.IdentifierTypeEnum;
import ir.atlasminds.monolith.modules.auth.application.dto.RegistrationRequestDTO;
import ir.atlasminds.monolith.modules.auth.application.dto.RegistrationResponseDTO;
import ir.atlasminds.monolith.modules.auth.application.exception.DuplicateIdentifierException;
import ir.atlasminds.monolith.modules.auth.application.exception.MissingDefaultRoleException;
import ir.atlasminds.monolith.modules.auth.persistence.repository.CredentialRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.RoleRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.UserRepository;
import ir.atlasminds.monolith.modules.auth.persistence.repository.UserRoleRepository;
import ir.atlasminds.monolith.modules.auth.application.service.AccountStatusRules;
import ir.atlasminds.monolith.modules.auth.application.service.IdentifierNormalizer;
import ir.atlasminds.monolith.modules.auth.application.service.MobileOtpTokenSupport;
import ir.atlasminds.monolith.modules.auth.application.service.RegistrationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.SQLException;
import java.time.Instant;

@Service
@RequiredArgsConstructor
@Slf4j
public class RegistrationServiceImpl implements RegistrationService {

    private static final String DEFAULT_ROLE = "ROLE_USER";
    private static final String IDENTIFIER_UNIQUE_CONSTRAINT = "uk_credentials_identifier_type_identifier";

    private final UserRepository userRepository;
    private final CredentialRepository credentialRepository;
    private final RoleRepository roleRepository;
    private final UserRoleRepository userRoleRepository;
    private final PasswordEncoder passwordEncoder;

    @Autowired(required = false)
    private MobileOtpTokenSupport otpSupport;

    @Override
    @Transactional
    public RegistrationResponseDTO register(RegistrationRequestDTO request) {
        IdentifierTypeEnum identifierType = request.identifierType();
        if (identifierType != IdentifierTypeEnum.USERNAME) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "New accounts require a username");
        }
        String identifier = IdentifierNormalizer.normalize(request.identifier(), identifierType);

        if (credentialRepository.findByIdentifierTypeAndIdentifier(identifierType, identifier).isPresent()) {
            log.warn("Registration rejected because the {} identifier is already in use", identifierType);
            throw new DuplicateIdentifierException();
        }

        RoleEntity role = roleRepository.findByName(DEFAULT_ROLE)
                .orElseThrow(MissingDefaultRoleException::new);

        Instant now = Instant.now();
        UserEntity user = userRepository.saveAndFlush(
                UserEntity.create(AccountStatusEnum.PENDING_VERIFICATION, now)
        );

        CredentialEntity credential = CredentialEntity.create(
                user,
                identifier,
                identifierType,
                passwordEncoder.encode(request.password()),
                false,
                now
        );

        try {
            credentialRepository.saveAndFlush(credential);
        } catch (DataIntegrityViolationException exception) {
            if (isDuplicateIdentifier(exception)) {
                log.warn("Registration rejected because the {} identifier is already in use", identifierType);
                throw new DuplicateIdentifierException();
            }
            log.error("Registration failed because of a data integrity violation", exception);
            throw exception;
        }

        userRoleRepository.saveAndFlush(UserRoleEntity.create(user, role, now));
        log.info("Registered user {} with identifier type {}", user.getId(), identifierType);

        return new RegistrationResponseDTO(user.getId(), identifier, identifierType, user.getStatus());
    }

    @Override
    @Transactional
    public void sendRegistrationOtp(String rawMobile) {
        if (otpSupport == null) return;
        String mobile = otpSupport.requireValidMobile(rawMobile);
        if (!otpSupport.allowRate("reg:" + mobile)) {
            throw new ir.atlasminds.monolith.modules.auth.application.exception.TooManyRequestsException();
        }
        CredentialEntity credential = credentialRepository
                .findByIdentifierTypeAndIdentifier(IdentifierTypeEnum.USERNAME, mobile)
                .orElse(null);
        if (credential == null || Boolean.TRUE.equals(credential.getVerified()) || !AccountStatusRules.canAuthenticate(credential.getUser())) {
            return;
        }
        otpSupport.issue("reg", mobile, credential.getUser());
    }

    @Override
    @Transactional
    public void verifyRegistrationOtp(String rawMobile, String rawCode) {
        if (otpSupport == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Code expired or invalid");
        }
        String mobile = otpSupport.requireValidMobile(rawMobile);
        UserEntity user = otpSupport.verify("reg", mobile, rawCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Code expired or invalid"));
        CredentialEntity credential = credentialRepository
                .findByIdentifierTypeAndIdentifier(IdentifierTypeEnum.USERNAME, mobile)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Code expired or invalid"));
        credential.setVerified(true);
        credential.assignUpdatedAt(Instant.now());
        if (user.getStatus() == AccountStatusEnum.PENDING_VERIFICATION) {
            user.setStatus(AccountStatusEnum.ACTIVE);
            user.assignUpdatedAt(Instant.now());
        }
    }

    private boolean isDuplicateIdentifier(DataIntegrityViolationException exception) {
        Throwable current = exception;
        while (current != null) {
            if (current instanceof ConstraintViolationException constraintViolation
                    && IDENTIFIER_UNIQUE_CONSTRAINT.equals(constraintViolation.getConstraintName())) {
                return true;
            }
            if (current instanceof SQLException sqlException
                    && "23505".equals(sqlException.getSQLState())
                    && sqlException.getMessage() != null
                    && sqlException.getMessage().contains(IDENTIFIER_UNIQUE_CONSTRAINT)) {
                return true;
            }
            current = current.getCause();
        }
        return false;
    }
}
