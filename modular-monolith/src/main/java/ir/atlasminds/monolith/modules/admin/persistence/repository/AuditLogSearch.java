package ir.atlasminds.monolith.modules.admin.persistence.repository;

import ir.atlasminds.monolith.modules.admin.persistence.entity.AdminAuditLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

public interface AuditLogSearch {

    Page<AdminAuditLog> search(Specification<AdminAuditLog> specification, Pageable pageable);
}
