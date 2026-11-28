package ir.atlasminds.admin.audit.repository;

import ir.atlasminds.admin.audit.domain.AdminAuditLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

public interface AuditLogSearch {

    Page<AdminAuditLog> search(Specification<AdminAuditLog> specification, Pageable pageable);
}
