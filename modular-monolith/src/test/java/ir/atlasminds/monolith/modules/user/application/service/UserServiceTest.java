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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    private static final Clock FIXED_CLOCK =
            Clock.fixed(Instant.parse("2026-06-15T00:00:00Z"), ZoneOffset.UTC);

    @Mock
    private UserRepository userRepository;

    @Mock
    private CurrentUser currentUser;

    private UserService userService;

    @BeforeEach
    void setUp() {
        userService = new UserService(userRepository, currentUser, FIXED_CLOCK, 8, 18);
    }

    private void asOwner(UUID authUserId) {
        when(currentUser.requireSubject()).thenReturn(authUserId);
    }

    @Test
    void createSavesTrimmedProfile() {
        UUID authId = UUID.randomUUID();
        asOwner(authId);
        when(userRepository.existsByAuthUserId(authId)).thenReturn(false);
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponse response = userService.create(
                new CreateUserRequest(authId, "  Sara ", " Ahmadi ", LocalDate.of(2015, 1, 1)));

        assertThat(response.authUserId()).isEqualTo(authId);
        assertThat(response.firstName()).isEqualTo("Sara");
        assertThat(response.lastName()).isEqualTo("Ahmadi");
    }

    @Test
    void createRejectsDuplicateAuthUserId() {
        UUID authId = UUID.randomUUID();
        asOwner(authId);
        when(userRepository.existsByAuthUserId(authId)).thenReturn(true);

        assertThatThrownBy(() -> userService.create(
                new CreateUserRequest(authId, "Sara", "Ahmadi", LocalDate.of(2015, 1, 1))))
                .isInstanceOf(DuplicateResourceException.class);
        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void createRejectsAnotherUsersAuthId() {
        UUID subject = UUID.randomUUID();
        UUID other = UUID.randomUUID();
        asOwner(subject);

        assertThatThrownBy(() -> userService.create(
                new CreateUserRequest(other, "Sara", "Ahmadi", LocalDate.of(2015, 1, 1))))
                .isInstanceOf(ProfileAccessDeniedException.class);
        verify(userRepository, never()).existsByAuthUserId(any());
    }

    @Test
    void createRejectsTooYoung() {
        UUID authId = UUID.randomUUID();
        asOwner(authId);
        when(userRepository.existsByAuthUserId(authId)).thenReturn(false);

        // 7 years old on 2026-06-15
        assertThatThrownBy(() -> userService.create(
                new CreateUserRequest(authId, "Sara", "Ahmadi", LocalDate.of(2019, 6, 16))))
                .isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void createRejectsTooOld() {
        UUID authId = UUID.randomUUID();
        asOwner(authId);
        when(userRepository.existsByAuthUserId(authId)).thenReturn(false);

        // 19 years old on 2026-06-15
        assertThatThrownBy(() -> userService.create(
                new CreateUserRequest(authId, "Sara", "Ahmadi", LocalDate.of(2007, 6, 15))))
                .isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void createAcceptsBoundaryAges() {
        UUID authIdMin = UUID.randomUUID();
        UUID authIdMax = UUID.randomUUID();
        when(currentUser.requireSubject()).thenReturn(authIdMin, authIdMax);
        when(userRepository.existsByAuthUserId(any())).thenReturn(false);
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        // exactly 8 today
        assertThat(userService.create(
                new CreateUserRequest(authIdMin, "A", "B", LocalDate.of(2018, 6, 15)))).isNotNull();

        // exactly 18 today
        assertThat(userService.create(
                new CreateUserRequest(authIdMax, "C", "D", LocalDate.of(2008, 6, 15)))).isNotNull();
    }

    @Test
    void getByIdThrowsWhenMissing() {
        UUID id = UUID.randomUUID();
        when(userRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> userService.getById(id))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void getByAuthUserIdReturnsProfile() {
        UUID authId = UUID.randomUUID();
        asOwner(authId);
        User existing = new User(authId, "Sara", "Ahmadi", LocalDate.of(2015, 1, 1));
        when(userRepository.findByAuthUserId(authId)).thenReturn(Optional.of(existing));

        UserResponse response = userService.getByAuthUserId(authId);

        assertThat(response.authUserId()).isEqualTo(authId);
        assertThat(response.firstName()).isEqualTo("Sara");
    }

    @Test
    void getByAuthUserIdHidesAnotherProfile() {
        UUID subject = UUID.randomUUID();
        UUID other = UUID.randomUUID();
        asOwner(subject);

        assertThatThrownBy(() -> userService.getByAuthUserId(other))
                .isInstanceOf(ProfileAccessDeniedException.class);
        verify(userRepository, never()).findByAuthUserId(any());
    }

    @Test
    void getByIdHidesAnotherProfile() {
        UUID subject = UUID.randomUUID();
        UUID other = UUID.randomUUID();
        UUID id = UUID.randomUUID();
        asOwner(subject);
        when(userRepository.findById(id)).thenReturn(Optional.of(
                new User(other, "Sara", "Ahmadi", LocalDate.of(2015, 1, 1))));

        assertThatThrownBy(() -> userService.getById(id))
                .isInstanceOf(ProfileAccessDeniedException.class);
    }

    @Test
    void adminCanReadAnotherProfileButCannotChangeIt() {
        UUID adminId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();
        UUID id = UUID.randomUUID();
        User existing = new User(ownerId, "Sara", "Ahmadi", LocalDate.of(2015, 1, 1));
        when(currentUser.isAdmin()).thenReturn(true);
        when(currentUser.requireSubject()).thenReturn(adminId);
        when(userRepository.findById(id)).thenReturn(Optional.of(existing));

        assertThat(userService.getById(id).authUserId()).isEqualTo(ownerId);
        assertThatThrownBy(() -> userService.update(id,
                new UpdateUserRequest("New", "Name", LocalDate.of(2014, 1, 1))))
                .isInstanceOf(ProfileAccessDeniedException.class);
        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void listIsRestrictedToAdministrators() {
        when(currentUser.isAdmin()).thenReturn(false);

        assertThatThrownBy(() -> userService.getAll(org.springframework.data.domain.PageRequest.of(0, 20)))
                .isInstanceOf(ProfileAccessDeniedException.class);
        verify(userRepository, never()).findAll(any(org.springframework.data.domain.Pageable.class));
    }

    @Test
    void getByAuthUserIdThrowsWhenMissing() {
        UUID authId = UUID.randomUUID();
        asOwner(authId);
        when(userRepository.findByAuthUserId(authId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> userService.getByAuthUserId(authId))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void updateChangesProfileButNotAuthUserId() {
        UUID id = UUID.randomUUID();
        UUID authId = UUID.randomUUID();
        asOwner(authId);
        User existing = new User(authId, "Old", "Name", LocalDate.of(2015, 1, 1));
        when(userRepository.findById(id)).thenReturn(Optional.of(existing));
        when(userRepository.saveAndFlush(existing)).thenReturn(existing);

        UserResponse response = userService.update(id,
                new UpdateUserRequest(" New ", " Person ", LocalDate.of(2014, 3, 3)));

        assertThat(response.firstName()).isEqualTo("New");
        assertThat(response.lastName()).isEqualTo("Person");
        assertThat(response.authUserId()).isEqualTo(authId);
    }

    @Test
    void updateRejectsAgeOutOfRange() {
        UUID id = UUID.randomUUID();
        UUID authId = UUID.randomUUID();
        asOwner(authId);
        User existing = new User(authId, "Old", "Name", LocalDate.of(2015, 1, 1));
        when(userRepository.findById(id)).thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> userService.update(id,
                new UpdateUserRequest("New", "Person", LocalDate.of(2005, 1, 1))))
                .isInstanceOf(BusinessRuleException.class);
        verify(userRepository, never()).saveAndFlush(any());
    }

    @Test
    void deleteRemovesExistingUser() {
        UUID id = UUID.randomUUID();
        UUID authId = UUID.randomUUID();
        asOwner(authId);
        User existing = new User(authId, "Sara", "Ahmadi", LocalDate.of(2015, 1, 1));
        when(userRepository.findById(id)).thenReturn(Optional.of(existing));

        userService.delete(id);

        verify(userRepository).delete(existing);
    }

    @Test
    void deleteThrowsWhenMissing() {
        UUID id = UUID.randomUUID();
        when(userRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> userService.delete(id))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(userRepository, never()).delete(any());
    }
}
