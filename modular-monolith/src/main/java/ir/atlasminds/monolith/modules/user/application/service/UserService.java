package ir.atlasminds.monolith.modules.user.application.service;

import ir.atlasminds.monolith.modules.user.application.dto.CreateUserRequest;
import ir.atlasminds.monolith.modules.user.application.dto.UpdateUserRequest;
import ir.atlasminds.monolith.modules.user.application.dto.UserResponse;
import ir.atlasminds.monolith.modules.user.persistence.entity.User;
import ir.atlasminds.monolith.modules.user.application.exception.BusinessRuleException;
import ir.atlasminds.monolith.modules.user.application.exception.DuplicateResourceException;
import ir.atlasminds.monolith.modules.user.application.exception.ProfileAccessDeniedException;
import ir.atlasminds.monolith.modules.user.application.exception.ResourceNotFoundException;
import ir.atlasminds.monolith.modules.user.persistence.repository.UserRepository;
import ir.atlasminds.monolith.modules.user.application.security.CurrentUser;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.Period;
import java.util.UUID;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final CurrentUser currentUser;
    private final Clock clock;
    private final int minAge;
    private final int maxAge;

    public UserService(
            UserRepository userRepository,
            CurrentUser currentUser,
            Clock clock,
            @Value("${atlasminds.user.age-limits.min:8}") int minAge,
            @Value("${atlasminds.user.age-limits.max:18}") int maxAge
    ) {
        this.userRepository = userRepository;
        this.currentUser = currentUser;
        this.clock = clock;
        this.minAge = minAge;
        this.maxAge = maxAge;
    }

    @Transactional("userTransactionManager")
    public UserResponse create(CreateUserRequest request) {
        requireOwner(request.authUserId());
        if (userRepository.existsByAuthUserId(request.authUserId())) {
            throw new DuplicateResourceException(
                    "User profile already exists for authUserId " + request.authUserId());
        }
        validateAge(request.dateOfBirth());

        User user = new User(
                request.authUserId(),
                request.firstName().strip(),
                request.lastName().strip(),
                request.dateOfBirth()
        );
        return UserResponse.from(userRepository.saveAndFlush(user));
    }

    @Transactional(transactionManager = "userTransactionManager", readOnly = true)
    public UserResponse getById(UUID id) {
        User user = findByIdOrThrow(id);
        requireOwnerOrAdmin(user.getAuthUserId());
        return UserResponse.from(user);
    }

    @Transactional(transactionManager = "userTransactionManager", readOnly = true)
    public UserResponse getByAuthUserId(UUID authUserId) {
        requireOwnerOrAdmin(authUserId);
        User user = userRepository.findByAuthUserId(authUserId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "User not found with authUserId " + authUserId));
        return UserResponse.from(user);
    }

    @Transactional(transactionManager = "userTransactionManager", readOnly = true)
    public Page<UserResponse> getAll(Pageable pageable) {
        if (!currentUser.isAdmin()) {
            throw new ProfileAccessDeniedException("Profile list is restricted to administrators");
        }
        return userRepository.findAll(pageable).map(UserResponse::from);
    }

    @Transactional("userTransactionManager")
    public UserResponse update(UUID id, UpdateUserRequest request) {
        User existing = findByIdOrThrow(id);
        requireOwner(existing.getAuthUserId());
        validateAge(request.dateOfBirth());

        existing.updateProfile(
                request.firstName().strip(),
                request.lastName().strip(),
                request.dateOfBirth()
        );
        return UserResponse.from(userRepository.saveAndFlush(existing));
    }

    @Transactional("userTransactionManager")
    public void delete(UUID id) {
        User existing = findByIdOrThrow(id);
        requireOwner(existing.getAuthUserId());
        userRepository.delete(existing);
    }

    private void requireOwner(UUID authUserId) {
        if (!currentUser.requireSubject().equals(authUserId)) {
            throw new ProfileAccessDeniedException("You can only change your own profile");
        }
    }

    private void requireOwnerOrAdmin(UUID authUserId) {
        if (currentUser.isAdmin()) {
            return;
        }
        if (!currentUser.requireSubject().equals(authUserId)) {
            throw new ProfileAccessDeniedException("You can only read your own profile");
        }
    }

    private User findByIdOrThrow(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id " + id));
    }

    private void validateAge(LocalDate dateOfBirth) {
        LocalDate today = LocalDate.now(clock);
        int age = Period.between(dateOfBirth, today).getYears();
        if (age < minAge || age > maxAge) {
            throw new BusinessRuleException(
                    "User age " + age + " is outside the allowed range of " + minAge + " to " + maxAge);
        }
    }
}
