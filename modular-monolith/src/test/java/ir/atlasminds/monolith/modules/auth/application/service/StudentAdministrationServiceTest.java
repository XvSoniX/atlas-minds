package ir.atlasminds.monolith.modules.auth.application.service;

import ir.atlasminds.monolith.modules.auth.persistence.entity.SchoolStudentEntity;
import ir.atlasminds.monolith.modules.auth.persistence.repository.*;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class StudentAdministrationServiceTest {
    private final SchoolStudentRepository students = mock(SchoolStudentRepository.class);
    private final StudentParentRepository parents = mock(StudentParentRepository.class);
    private final SchoolTransferRepository transfers = mock(SchoolTransferRepository.class);
    private final StudentMobileChangeRepository mobileChanges = mock(StudentMobileChangeRepository.class);
    private final StudentDeletionRequestRepository deletions = mock(StudentDeletionRequestRepository.class);
    private final UUID id = UUID.randomUUID();
    private StudentFamilyService service;
    private SchoolStudentEntity student;

    @BeforeEach void setup() {
        service = new StudentFamilyService(students, parents, transfers,
                mock(OrganizationApplicationRepository.class), mock(RoleApplicationRepository.class), mobileChanges, deletions);
        student = new SchoolStudentEntity(); student.setId(id); student.setSchoolId(UUID.randomUUID()); student.setActive(false);
        when(students.findLocked(id)).thenReturn(Optional.of(student));
    }

    @Test void rejectsPermanentDeletionWhileStudentIsActive() {
        student.setActive(true);
        assertThatThrownBy(() -> service.adminDelete(id)).isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Deactivate student before permanent deletion");
        verify(students, never()).delete(any());
    }

    @Test void rejectsPermanentDeletionWhenParentIsLinked() {
        when(parents.existsByStudentId(id)).thenReturn(true);
        assertThatThrownBy(() -> service.adminDelete(id)).isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Student has linked records");
        verify(students, never()).delete(any());
    }

    @Test void permanentlyDeletesInactiveUnlinkedStudent() {
        service.adminDelete(id);
        verify(students).delete(student);
        assertThat(student.isActive()).isFalse();
    }
}
