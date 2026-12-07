package ir.atlasminds.monolith.modules.auth.application.service;

import ir.atlasminds.monolith.modules.auth.domain.enums.BusinessRole;
import ir.atlasminds.monolith.modules.auth.domain.enums.RoleRequestStatus;
import ir.atlasminds.monolith.modules.auth.persistence.entity.*;
import ir.atlasminds.monolith.modules.auth.persistence.repository.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class StudentFamilyService {
    public static final String INDEPENDENT_SCHOOL_LABEL = "مستقل / آزاد";
    public record Registration(String firstName, String lastName, String nationalId, String parentMobileOne, String parentMobileTwo) {}
    public record ParentStudentRegistration(String firstName, String lastName, String nationalId, String birthDateJalali) {}
    public record Link(String firstName, String lastName, String nationalId, String birthDateJalali) {}
    public record StudentView(UUID id, UUID schoolId, String schoolName, String firstName, String lastName,
                              String nationalId, String birthDateJalali, boolean active) {}
    public record TransferView(UUID id, UUID studentId, UUID sourceSchoolId, UUID destinationSchoolId,
                               UUID parentId, String status, String note, Instant createdAt, Instant updatedAt,
                               String studentFirstName, String studentLastName, String studentNationalId,
                               String sourceSchoolName, String destinationSchoolName) {}
    public record SchoolView(UUID id, String name) {}
    public record AssessmentEntry(UUID studentId, int age, String status, UUID schoolId, String schoolName,
                                  String nationalId, String parentMobile) {}
    public record AdminStudent(UUID id, UUID schoolId, String schoolName, String firstName, String lastName,
                               String nationalId, String parentMobileOne, String parentMobileTwo, boolean active) {}
    public record DeletionRequest(UUID id, UUID studentId, UUID schoolId, String studentName, String reason,
                                  String status, String reviewNote, Instant createdAt) {}
    private final SchoolStudentRepository students;
    private final StudentParentRepository parents;
    private final SchoolTransferRepository transfers;
    private final OrganizationApplicationRepository organizations;
    private final RoleApplicationRepository roles;
    private final StudentMobileChangeRepository mobileChanges;
    private final StudentDeletionRequestRepository deletionRequests;

    public StudentFamilyService(SchoolStudentRepository students, StudentParentRepository parents, SchoolTransferRepository transfers,
                                OrganizationApplicationRepository organizations, RoleApplicationRepository roles,
                                StudentMobileChangeRepository mobileChanges, StudentDeletionRequestRepository deletionRequests) {
        this.students = students; this.parents = parents; this.transfers = transfers; this.organizations = organizations;
        this.roles = roles; this.mobileChanges = mobileChanges; this.deletionRequests = deletionRequests;
    }

    @Transactional
    public StudentView register(UUID actor, UUID schoolId, Registration input) {
        schoolManager(actor, schoolId);
        String first = required(input.firstName(), 100), last = required(input.lastName(), 100), national = required(input.nationalId(), 10);
        String mobile = required(input.parentMobileOne(), 11), second = optional(input.parentMobileTwo(), 11);
        if (!validNationalId(national) || !mobile.matches("09[0-9]{9}") || (second != null && (!second.matches("09[0-9]{9}") || second.equals(mobile))))
            throw error(HttpStatus.BAD_REQUEST, "Invalid national ID or parent mobile");
        var existingOpt = students.findLockedByNationalId(national);
        if (existingOpt.isPresent()) {
            var existing = existingOpt.get();
            if (!existing.isActive()) {
                throw error(HttpStatus.CONFLICT, "Student record is inactive");
            }
            if (existing.getSchoolId() != null) {
                throw error(HttpStatus.CONFLICT, "Student already exists");
            }
            // Adopt independent student into this school without duplicating nationalId
            existing.setSchoolId(schoolId);
            if (second != null && !second.equals(existing.getParentMobileOne()) && existing.getParentMobileTwo() == null) {
                existing.setParentMobileTwo(second);
            }
            return view(students.save(existing));
        }
        var student = new SchoolStudentEntity();
        student.setId(UUID.randomUUID()); student.setSchoolId(schoolId); student.setFirstName(first); student.setLastName(last);
        student.setNationalId(national); student.setParentMobileOne(mobile); student.setParentMobileTwo(second); student.setCreatedAt(Instant.now());
        return view(students.save(student));
    }

    @Transactional
    public StudentView registerByParent(UUID parentId, ParentStudentRegistration input) {
        var parent = roles.findByUserIdAndRequestedRole(parentId, BusinessRole.PARENT)
                .filter(role -> role.getStatus() == RoleRequestStatus.APPROVED && role.isMobileVerified())
                .orElseThrow(() -> error(HttpStatus.FORBIDDEN, "Approved parent with verified mobile required"));
        String first = required(input.firstName(), 100);
        String last = required(input.lastName(), 100);
        String national = required(input.nationalId(), 10);
        if (!validNationalId(national)) {
            throw error(HttpStatus.BAD_REQUEST, "Invalid national ID");
        }
        LocalDate birth;
        try {
            birth = JalaliDate.parse(input.birthDateJalali());
        } catch (IllegalArgumentException ex) {
            throw error(HttpStatus.BAD_REQUEST, ex.getMessage());
        }
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Tehran"));
        int age = java.time.Period.between(birth, today).getYears();
        if (birth.isAfter(today) || age < 8 || age > 18) {
            throw error(HttpStatus.BAD_REQUEST, "Student must be between 8 and 18 years old");
        }
        String normalizedJalali = JalaliDate.normalize(input.birthDateJalali());

        var existingOpt = students.findLockedByNationalId(national);
        if (existingOpt.isPresent()) {
            var existing = existingOpt.get();
            if (!existing.isActive()) {
                throw error(HttpStatus.CONFLICT, "Student is inactive");
            }
            if (!existing.getFirstName().equals(first) || !existing.getLastName().equals(last)
                    || (existing.getBirthDate() != null && !existing.getBirthDate().equals(birth))) {
                throw error(HttpStatus.CONFLICT, "Student with this national ID already exists");
            }
            if (!parents.existsByStudentIdAndParentId(existing.getId(), parentId)) {
                if (parents.countByStudentId(existing.getId()) >= 2) {
                    throw error(HttpStatus.CONFLICT, "Student already has two parents");
                }
                if (existing.getParentMobileTwo() == null && !parent.getMobile().equals(existing.getParentMobileOne())) {
                    existing.setParentMobileTwo(parent.getMobile());
                }
                var link = new StudentParentEntity();
                link.setId(UUID.randomUUID());
                link.setStudentId(existing.getId());
                link.setParentId(parentId);
                link.setLinkedMobile(parent.getMobile());
                link.setCreatedAt(Instant.now());
                parents.save(link);
            }
            if (existing.getBirthDate() == null) {
                existing.setBirthDate(birth);
                existing.setBirthJalali(normalizedJalali);
            }
            return view(existing);
        }

        var student = new SchoolStudentEntity();
        student.setId(UUID.randomUUID());
        student.setSchoolId(null);
        student.setFirstName(first);
        student.setLastName(last);
        student.setNationalId(national);
        student.setParentMobileOne(parent.getMobile());
        student.setBirthDate(birth);
        student.setBirthJalali(normalizedJalali);
        student.setCreatedAt(Instant.now());
        students.save(student);

        var link = new StudentParentEntity();
        link.setId(UUID.randomUUID());
        link.setStudentId(student.getId());
        link.setParentId(parentId);
        link.setLinkedMobile(parent.getMobile());
        link.setCreatedAt(Instant.now());
        parents.save(link);
        return view(student);
    }

    @Transactional(readOnly = true)
    public List<StudentView> schoolStudents(UUID actor, UUID schoolId) {
        schoolManager(actor, schoolId);
        return students.findBySchoolIdAndActiveTrue(schoolId).stream().map(this::view).toList();
    }

    @Transactional(readOnly = true)
    public Registration schoolStudentDetails(UUID actor, UUID schoolId, UUID studentId) {
        schoolManager(actor, schoolId);
        var student = students.findById(studentId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        if (!student.isActive() || !schoolId.equals(student.getSchoolId())) throw error(HttpStatus.NOT_FOUND, "Active student not found");
        return new Registration(student.getFirstName(), student.getLastName(), student.getNationalId(), student.getParentMobileOne(), student.getParentMobileTwo());
    }

    @Transactional(readOnly = true)
    public List<SchoolView> schoolDestinations(UUID actor, UUID schoolId) {
        schoolManager(actor, schoolId);
        return organizations.findByKindAndStatusOrderByNameAsc("SCHOOL", RoleRequestStatus.APPROVED).stream()
                .filter(school -> !school.getId().equals(schoolId))
                .map(school -> new SchoolView(school.getId(), school.getName())).toList();
    }

    @Transactional
    public StudentView link(UUID parentId, Link input) {
        var parent = roles.findByUserIdAndRequestedRole(parentId, BusinessRole.PARENT)
                .filter(role -> role.getStatus() == RoleRequestStatus.APPROVED && role.isMobileVerified())
                .orElseThrow(() -> error(HttpStatus.FORBIDDEN, "Approved parent with verified mobile required"));
        String national = required(input.nationalId(), 10);
        var student = students.findLockedByNationalId(national).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Matching student not found"));
        if (!student.isActive()) throw error(HttpStatus.CONFLICT, "Student is inactive");
        if (!student.getFirstName().equals(required(input.firstName(), 100)) || !student.getLastName().equals(required(input.lastName(), 100))
                || (!parent.getMobile().equals(student.getParentMobileOne()) && !parent.getMobile().equals(student.getParentMobileTwo())))
            throw error(HttpStatus.NOT_FOUND, "Matching student not found");
        LocalDate birth;
        try { birth = JalaliDate.parse(input.birthDateJalali()); }
        catch (IllegalArgumentException ex) { throw error(HttpStatus.BAD_REQUEST, ex.getMessage()); }
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Tehran"));
        int age = java.time.Period.between(birth, today).getYears();
        if (birth.isAfter(today) || age < 8 || age > 18) throw error(HttpStatus.BAD_REQUEST, "Student must be between 8 and 18 years old");
        if (student.getBirthDate() != null && !student.getBirthDate().equals(birth)) throw error(HttpStatus.CONFLICT, "Birth date does not match");
        if (!parents.existsByStudentIdAndParentId(student.getId(), parentId)) {
            if (parents.countByStudentId(student.getId()) >= 2) throw error(HttpStatus.CONFLICT, "Student already has two parents");
            var link = new StudentParentEntity(); link.setId(UUID.randomUUID()); link.setStudentId(student.getId());
            link.setParentId(parentId); link.setLinkedMobile(parent.getMobile()); link.setCreatedAt(Instant.now()); parents.save(link);
        }
        student.setBirthDate(birth); student.setBirthJalali(JalaliDate.normalize(input.birthDateJalali()));
        return view(student);
    }

    @Transactional(readOnly = true)
    public List<StudentView> children(UUID parentId) {
        requireParent(parentId);
        return parents.findByParentId(parentId).stream().map(link -> students.findById(link.getStudentId()).orElseThrow()).map(this::view).toList();
    }

    @Transactional(readOnly = true)
    public List<SchoolView> schools(UUID parentId) {
        requireParent(parentId);
        return organizations.findByKindAndStatusOrderByNameAsc("SCHOOL", RoleRequestStatus.APPROVED).stream()
                .map(school -> new SchoolView(school.getId(), school.getName())).toList();
    }

    @Transactional(readOnly = true)
    public AssessmentEntry assessmentEntry(UUID parentId, UUID studentId) {
        requireParent(parentId);
        if (!parents.existsByStudentIdAndParentId(studentId, parentId)) throw error(HttpStatus.NOT_FOUND, "Student not found");
        var student = students.findById(studentId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        if (student.getBirthDate() == null) throw error(HttpStatus.CONFLICT, "Birth date is required");
        int age = java.time.Period.between(student.getBirthDate(), LocalDate.now(java.time.ZoneId.of("Asia/Tehran"))).getYears();
        return new AssessmentEntry(
                studentId,
                age,
                student.isActive() ? "PAYMENT_MANAGED_BY_ASSESSMENT" : "INACTIVE",
                student.getSchoolId(),
                schoolName(student.getSchoolId()),
                student.getNationalId(),
                student.getParentMobileOne()
        );
    }

    @Transactional
    public TransferView requestTransfer(UUID parentId, UUID studentId, UUID destinationId) {
        requireParent(parentId);
        var student = students.findLocked(studentId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        if (!student.isActive()) throw error(HttpStatus.CONFLICT, "Student is inactive");
        if (!parents.existsByStudentIdAndParentId(studentId, parentId)) throw error(HttpStatus.NOT_FOUND, "Student not found");
        if (student.getSchoolId() == null) throw error(HttpStatus.BAD_REQUEST, "Independent student has no current school");
        approvedSchool(destinationId);
        if (student.getSchoolId().equals(destinationId)) throw error(HttpStatus.BAD_REQUEST, "Destination is the current school");
        if (transfers.existsByStudentIdAndStatusIn(studentId, List.of("PARENT_REQUESTED", "PARENT_APPROVAL_PENDING", "DESTINATION_PENDING")))
            throw error(HttpStatus.CONFLICT, "A transfer is already in progress");
        var request = new SchoolTransferEntity(); request.setId(UUID.randomUUID()); request.setStudentId(studentId);
        request.setSourceSchoolId(student.getSchoolId()); request.setDestinationSchoolId(destinationId); request.setParentId(parentId);
        request.setStatus("PARENT_REQUESTED"); request.setCreatedAt(Instant.now()); request.setUpdatedAt(Instant.now());
        return transfer(transfers.save(request));
    }

    @Transactional
    public TransferView managerTransfer(UUID manager, UUID schoolId, UUID studentId, UUID destinationId) {
        schoolManager(manager, schoolId);
        var student = students.findLocked(studentId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        if (!student.isActive() || !schoolId.equals(student.getSchoolId())) throw error(HttpStatus.NOT_FOUND, "Active student not found");
        approvedSchool(destinationId);
        if (schoolId.equals(destinationId)) throw error(HttpStatus.BAD_REQUEST, "Destination is the current school");
        if (parents.countByStudentId(studentId) == 0) throw error(HttpStatus.CONFLICT, "A linked parent is required");
        if (transfers.existsByStudentIdAndStatusIn(studentId, List.of("PARENT_REQUESTED", "PARENT_APPROVAL_PENDING", "DESTINATION_PENDING")))
            throw error(HttpStatus.CONFLICT, "A transfer is already in progress");
        var request = new SchoolTransferEntity(); request.setId(UUID.randomUUID()); request.setStudentId(studentId);
        request.setSourceSchoolId(schoolId); request.setDestinationSchoolId(destinationId);
        request.setStatus("PARENT_APPROVAL_PENDING"); request.setCreatedAt(Instant.now()); request.setUpdatedAt(Instant.now());
        return transfer(transfers.save(request));
    }

    @Transactional
    public TransferView parentDecision(UUID parent, UUID requestId, boolean approve, String note) {
        requireParent(parent);
        var request = transfers.findLocked(requestId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Transfer not found"));
        if (!parents.existsByStudentIdAndParentId(request.getStudentId(), parent)) throw error(HttpStatus.NOT_FOUND, "Transfer not found");
        if (!request.getStatus().equals("PARENT_APPROVAL_PENDING")) throw error(HttpStatus.CONFLICT, "Parent decision is not pending");
        var student = students.findLocked(request.getStudentId()).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        if (!student.isActive() || !student.getSchoolId().equals(request.getSourceSchoolId())) throw error(HttpStatus.CONFLICT, "Student is inactive or school changed");
        approvedSchool(request.getDestinationSchoolId());
        request.setParentId(parent); request.setStatus(approve ? "DESTINATION_PENDING" : "PARENT_REJECTED");
        if (!approve) request.setNote(required(note, 1000));
        request.setUpdatedAt(Instant.now());
        return transfer(request);
    }

    @Transactional
    public StudentView updateStudent(UUID manager, UUID schoolId, UUID studentId, Registration input) {
        schoolManager(manager, schoolId);
        var student = students.findLocked(studentId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        if (!student.isActive() || !schoolId.equals(student.getSchoolId())) throw error(HttpStatus.NOT_FOUND, "Active student not found");
        String first = required(input.firstName(), 100), last = required(input.lastName(), 100), national = required(input.nationalId(), 10);
        if (!validNationalId(national)) throw error(HttpStatus.BAD_REQUEST, "Invalid national ID");
        if (!student.getNationalId().equals(national) && students.existsByNationalId(national)) throw error(HttpStatus.CONFLICT, "Student already exists");
        if (!java.util.Objects.equals(student.getParentMobileOne(), input.parentMobileOne()) || !java.util.Objects.equals(student.getParentMobileTwo(), optional(input.parentMobileTwo(), 11)))
            throw error(HttpStatus.BAD_REQUEST, "Use the mobile change request endpoint to change a parent mobile");
        student.setFirstName(first); student.setLastName(last); student.setNationalId(national);
        return view(student);
    }

    @Transactional
    public void deactivate(UUID manager, UUID schoolId, UUID studentId) {
        schoolManager(manager, schoolId);
        var student = students.findLocked(studentId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        if (!student.getSchoolId().equals(schoolId)) throw error(HttpStatus.NOT_FOUND, "Student not found");
        student.setActive(false);
    }

    @Transactional
    public StudentMobileChangeEntity changeMobile(UUID manager, UUID schoolId, UUID studentId, String oldMobile, String newMobile) {
        schoolManager(manager, schoolId);
        var student = students.findLocked(studentId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        if (!student.isActive() || !schoolId.equals(student.getSchoolId())) throw error(HttpStatus.NOT_FOUND, "Active student not found");
        oldMobile = optional(oldMobile, 11); newMobile = required(newMobile, 11);
        if (oldMobile == null) {
            if (student.getParentMobileTwo() != null || !newMobile.matches("09[0-9]{9}") || newMobile.equals(student.getParentMobileOne()))
                throw error(HttpStatus.BAD_REQUEST, "Cannot add parent mobile");
            student.setParentMobileTwo(newMobile);
            return null;
        }
        if (!newMobile.matches("09[0-9]{9}") || oldMobile.equals(newMobile) || newMobile.equals(student.getParentMobileOne()) || newMobile.equals(student.getParentMobileTwo()))
            throw error(HttpStatus.BAD_REQUEST, "Invalid new mobile");
        if (!oldMobile.equals(student.getParentMobileOne()) && !oldMobile.equals(student.getParentMobileTwo())) throw error(HttpStatus.NOT_FOUND, "Mobile not found");
        if (mobileChanges.existsByStudentIdAndOldMobileAndStatus(studentId, oldMobile, "PENDING")) throw error(HttpStatus.CONFLICT, "Mobile change already pending");
        UUID linkedParent = null;
        for (var link : parents.findByStudentId(studentId)) {
            var role = roles.findByUserIdAndRequestedRole(link.getParentId(), BusinessRole.PARENT).orElse(null);
            String linkedMobile = link.getLinkedMobile() != null ? link.getLinkedMobile() : role == null ? null : role.getMobile();
            if (linkedMobile == null) throw error(HttpStatus.CONFLICT, "Linked parent mobile requires reconciliation");
            if (oldMobile.equals(linkedMobile)) {
                if (linkedParent != null) throw error(HttpStatus.CONFLICT, "Multiple linked parents use this mobile");
                linkedParent = link.getParentId();
            }
        }
        if (linkedParent == null) {
            setMobile(student, oldMobile, newMobile);
            return null;
        }
        var request = new StudentMobileChangeEntity(); request.setId(UUID.randomUUID()); request.setStudentId(studentId); request.setSchoolId(schoolId);
        request.setParentId(linkedParent); request.setOldMobile(oldMobile); request.setNewMobile(newMobile); request.setStatus("PENDING");
        request.setCreatedAt(Instant.now()); request.setUpdatedAt(Instant.now()); return mobileChanges.save(request);
    }

    @Transactional(readOnly = true)
    public List<StudentMobileChangeEntity> parentMobileChanges(UUID parent) { requireParent(parent); return mobileChanges.findByParentIdOrderByCreatedAtDesc(parent); }

    @Transactional
    public StudentMobileChangeEntity decideMobileChange(UUID parent, UUID id, boolean approve) {
        requireParent(parent);
        var request = mobileChanges.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Request not found"));
        if (!request.getParentId().equals(parent)) throw error(HttpStatus.NOT_FOUND, "Request not found");
        if (!request.getStatus().equals("PENDING")) throw error(HttpStatus.CONFLICT, "Request is not pending");
        var student = students.findLocked(request.getStudentId()).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        if (!student.isActive() || !student.getSchoolId().equals(request.getSchoolId())) throw error(HttpStatus.CONFLICT, "Student is inactive or school changed");
        if (approve) {
            setMobile(student, request.getOldMobile(), request.getNewMobile());
            var link = parents.findByStudentId(student.getId()).stream().filter(item -> item.getParentId().equals(parent))
                    .findFirst().orElseThrow(() -> error(HttpStatus.CONFLICT, "Parent is no longer linked"));
            link.setLinkedMobile(request.getNewMobile());
        }
        request.setStatus(approve ? "APPROVED" : "REJECTED"); request.setUpdatedAt(Instant.now()); return request;
    }

    private void setMobile(SchoolStudentEntity student, String oldMobile, String newMobile) {
        if (newMobile.equals(student.getParentMobileOne()) || newMobile.equals(student.getParentMobileTwo())) throw error(HttpStatus.CONFLICT, "Mobile already registered");
        if (oldMobile.equals(student.getParentMobileOne())) student.setParentMobileOne(newMobile);
        else if (oldMobile.equals(student.getParentMobileTwo())) student.setParentMobileTwo(newMobile);
        else throw error(HttpStatus.CONFLICT, "Mobile changed since request");
    }

    @Transactional
    public TransferView advance(UUID manager, UUID requestId, boolean approve, String note) {
        var request = transfers.findLocked(requestId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Transfer not found"));
        UUID school = request.getStatus().equals("PARENT_REQUESTED") ? request.getSourceSchoolId() : request.getDestinationSchoolId();
        schoolManager(manager, school);
        if (!request.getStatus().equals("PARENT_REQUESTED") && !request.getStatus().equals("DESTINATION_PENDING"))
            throw error(HttpStatus.CONFLICT, "Transfer is not pending");
        var student = students.findLocked(request.getStudentId()).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        if (!student.isActive() || !student.getSchoolId().equals(request.getSourceSchoolId())) throw error(HttpStatus.CONFLICT, "Student is inactive or school has changed");
        if (approve) {
            approvedSchool(request.getDestinationSchoolId());
            if (request.getStatus().equals("PARENT_REQUESTED")) request.setStatus("DESTINATION_PENDING");
            else { student.setSchoolId(request.getDestinationSchoolId()); request.setStatus("COMPLETED"); }
        } else {
            request.setNote(required(note, 1000));
            request.setStatus(request.getStatus().equals("PARENT_REQUESTED") ? "SOURCE_REJECTED" : "DESTINATION_REJECTED");
        }
        request.setUpdatedAt(Instant.now());
        return transfer(request);
    }

    @Transactional(readOnly = true)
    public List<TransferView> parentTransfers(UUID parent) {
        requireParent(parent);
        var studentIds = parents.findByParentId(parent).stream().map(StudentParentEntity::getStudentId).toList();
        if (studentIds.isEmpty()) return List.of();
        return transfers.findByStudentIdInOrderByCreatedAtDesc(studentIds).stream().map(this::transfer).toList();
    }
    @Transactional(readOnly = true)
    public List<TransferView> schoolTransfers(UUID manager, UUID schoolId) {
        schoolManager(manager, schoolId);
        return transfers.findBySourceSchoolIdOrDestinationSchoolIdOrderByCreatedAtDesc(schoolId, schoolId).stream()
                .filter(request -> !request.getDestinationSchoolId().equals(schoolId)
                        || (!request.getStatus().equals("PARENT_REQUESTED") && !request.getStatus().equals("PARENT_APPROVAL_PENDING") && !request.getStatus().equals("PARENT_REJECTED") && !request.getStatus().equals("SOURCE_REJECTED")))
                .map(this::transfer).toList();
    }

    @Transactional(readOnly = true)
    public List<AdminStudent> adminStudents() {
        return students.findAll().stream().map(this::adminView).toList();
    }

    @Transactional(readOnly = true)
    public AdminStudent adminStudent(UUID id) {
        return adminView(students.findById(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found")));
    }

    @Transactional
    public AdminStudent adminCreate(UUID admin, UUID schoolId, Registration input) {
        StudentView created = register(admin, schoolId, input);
        return adminStudent(created.id());
    }

    @Transactional
    public AdminStudent adminUpdate(UUID id, Registration input) {
        var student = students.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        String first = required(input.firstName(), 100), last = required(input.lastName(), 100);
        String national = required(input.nationalId(), 10), mobile = required(input.parentMobileOne(), 11);
        String second = optional(input.parentMobileTwo(), 11);
        if (!validNationalId(national) || !mobile.matches("09[0-9]{9}") || (second != null && (!second.matches("09[0-9]{9}") || second.equals(mobile))))
            throw error(HttpStatus.BAD_REQUEST, "Invalid national ID or parent mobile");
        if (!student.getNationalId().equals(national) && students.existsByNationalId(national))
            throw error(HttpStatus.CONFLICT, "Student already exists");
        if ((!student.getParentMobileOne().equals(mobile) || !java.util.Objects.equals(student.getParentMobileTwo(), second))
                && parents.existsByStudentId(id))
            throw error(HttpStatus.CONFLICT, "Linked parent mobile cannot be changed directly");
        student.setFirstName(first); student.setLastName(last); student.setNationalId(national);
        student.setParentMobileOne(mobile); student.setParentMobileTwo(second);
        return adminView(student);
    }

    @Transactional
    public AdminStudent adminSetActive(UUID id, boolean active) {
        var student = students.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        student.setActive(active);
        return adminView(student);
    }

    @Transactional
    public void adminDelete(UUID id) {
        var student = students.findLocked(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        if (student.isActive()) throw error(HttpStatus.CONFLICT, "Deactivate student before permanent deletion");
        if (parents.existsByStudentId(id) || transfers.existsByStudentId(id) || mobileChanges.existsByStudentId(id))
            throw error(HttpStatus.CONFLICT, "Student has linked records and cannot be permanently deleted");
        deletionRequests.findBySchoolIdOrderByCreatedAtDesc(student.getSchoolId()).stream()
                .filter(request -> request.getStudentId().equals(id) && request.getStatus().equals("PENDING"))
                .forEach(request -> { request.setStatus("APPROVED"); request.setReviewedAt(Instant.now()); });
        students.delete(student);
    }

    @Transactional
    public DeletionRequest requestDeletion(UUID manager, UUID schoolId, UUID studentId, String reason) {
        schoolManager(manager, schoolId);
        var student = students.findById(studentId).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
        if (!student.getSchoolId().equals(schoolId)) throw error(HttpStatus.NOT_FOUND, "Student not found");
        if (deletionRequests.existsByStudentIdAndStatus(studentId, "PENDING"))
            throw error(HttpStatus.CONFLICT, "Student deletion request already pending");
        var request = new StudentDeletionRequestEntity();
        request.setId(UUID.randomUUID()); request.setStudentId(studentId); request.setSchoolId(schoolId);
        request.setRequesterId(manager); request.setReason(required(reason, 1000)); request.setStatus("PENDING");
        request.setCreatedAt(Instant.now());
        return deletionView(deletionRequests.save(request));
    }

    @Transactional(readOnly = true)
    public List<DeletionRequest> schoolDeletionRequests(UUID manager, UUID schoolId) {
        schoolManager(manager, schoolId);
        return deletionRequests.findBySchoolIdOrderByCreatedAtDesc(schoolId).stream().map(this::deletionView).toList();
    }

    @Transactional(readOnly = true)
    public List<DeletionRequest> adminDeletionRequests() {
        return deletionRequests.findAllByOrderByCreatedAtDesc().stream().map(this::deletionView).toList();
    }

    @Transactional
    public DeletionRequest adminDecideDeletion(UUID id, boolean approve, String note) {
        var request = deletionRequests.findById(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Request not found"));
        if (!request.getStatus().equals("PENDING")) throw error(HttpStatus.CONFLICT, "Request is not pending");
        if (approve) {
            var student = students.findLocked(request.getStudentId()).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student not found"));
            if (parents.existsByStudentId(student.getId()) || transfers.existsByStudentId(student.getId()) || mobileChanges.existsByStudentId(student.getId()))
                throw error(HttpStatus.CONFLICT, "Student has linked records and cannot be permanently deleted");
            students.delete(student);
        }
        request.setStatus(approve ? "APPROVED" : "REJECTED");
        request.setReviewNote(optional(note, 1000)); request.setReviewedAt(Instant.now());
        return deletionView(request);
    }

    private AdminStudent adminView(SchoolStudentEntity student) {
        return new AdminStudent(student.getId(), student.getSchoolId(), schoolName(student.getSchoolId()),
                student.getFirstName(), student.getLastName(), student.getNationalId(), student.getParentMobileOne(),
                student.getParentMobileTwo(), student.isActive());
    }

    private DeletionRequest deletionView(StudentDeletionRequestEntity request) {
        var student = students.findById(request.getStudentId()).orElse(null);
        String name = student == null ? "دانش‌آموز حذف‌شده" : student.getFirstName() + " " + student.getLastName();
        return new DeletionRequest(request.getId(), request.getStudentId(), request.getSchoolId(), name,
                request.getReason(), request.getStatus(), request.getReviewNote(), request.getCreatedAt());
    }

    private void requireParent(UUID id) {
        if (!roles.existsByUserIdAndRequestedRoleAndStatus(id, BusinessRole.PARENT, RoleRequestStatus.APPROVED))
            throw error(HttpStatus.FORBIDDEN, "Approved parent required");
    }
    private OrganizationApplicationEntity approvedSchool(UUID id) {
        if (id == null) throw error(HttpStatus.BAD_REQUEST, "Destination school is required");
        return organizations.findById(id).filter(org -> org.getKind().equals("SCHOOL") && org.getStatus() == RoleRequestStatus.APPROVED)
                .orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "Destination school is not approved"));
    }
    private void schoolManager(UUID actor, UUID id) {
        var school = approvedSchool(id);
        var authentication = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.isAuthenticated() && actor.toString().equals(authentication.getName())
                && authentication.getAuthorities().stream().anyMatch(authority -> authority.getAuthority().equals("ROLE_ADMIN"))) return;
        if (!school.getManagerId().equals(actor) || !roles.existsByUserIdAndRequestedRoleAndStatus(actor, BusinessRole.SCHOOL_MANAGER, RoleRequestStatus.APPROVED))
            throw error(HttpStatus.FORBIDDEN, "Approved school manager required");
    }
    private String schoolName(UUID schoolId) {
        return schoolId == null ? INDEPENDENT_SCHOOL_LABEL : approvedSchool(schoolId).getName();
    }
    private StudentView view(SchoolStudentEntity value) {
        return new StudentView(value.getId(), value.getSchoolId(), schoolName(value.getSchoolId()), value.getFirstName(),
                value.getLastName(), value.getNationalId(), value.getBirthJalali(), value.isActive());
    }
    private TransferView transfer(SchoolTransferEntity value) {
        var student = students.findById(value.getStudentId()).orElseThrow();
        return new TransferView(value.getId(), value.getStudentId(), value.getSourceSchoolId(), value.getDestinationSchoolId(),
                value.getParentId(), value.getStatus(), value.getNote(), value.getCreatedAt(), value.getUpdatedAt(),
                student.getFirstName(), student.getLastName(), student.getNationalId(),
                approvedSchool(value.getSourceSchoolId()).getName(), approvedSchool(value.getDestinationSchoolId()).getName());
    }
    private String optional(String value, int max) { return value == null || value.isBlank() ? null : required(value, max); }
    private String required(String value, int max) {
        if (value == null || value.isBlank() || value.trim().length() > max) throw error(HttpStatus.BAD_REQUEST, "Invalid field");
        return value.trim();
    }
    private boolean validNationalId(String value) {
        if (!value.matches("[0-9]{10}") || value.chars().distinct().count() == 1) return false;
        int sum = 0; for (int index = 0; index < 9; index++) sum += (value.charAt(index) - '0') * (10 - index);
        int remainder = sum % 11, check = value.charAt(9) - '0'; return remainder < 2 ? check == remainder : check == 11 - remainder;
    }
    private ResponseStatusException error(HttpStatus status, String message) { return new ResponseStatusException(status, message); }
}
