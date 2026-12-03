package ir.atlasminds.monolith.modules.consulting.application.service;

import java.util.UUID;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import ir.atlasminds.monolith.platform.BusinessOrganizationProvisioning;

@Service
public class BusinessOrganizationProvisioner implements BusinessOrganizationProvisioning {
    private final JdbcTemplate jdbc;

    public BusinessOrganizationProvisioner(@Qualifier("consultingDataSource") DataSource dataSource) {
        this.jdbc = new JdbcTemplate(dataSource);
    }

    @Transactional(transactionManager = "consultingTransactionManager", propagation = Propagation.REQUIRES_NEW)
    public void ensureOrganization(UUID id, String name, String kind, UUID manager) {
        Integer count = jdbc.queryForObject("select count(*) from organizations where id = ?", Integer.class, id);
        if (count == null || count == 0) {
            jdbc.update("insert into organizations (id, name, type, status, quota_limit, created_at) values (?, ?, ?, 'ACTIVE', 100, CURRENT_TIMESTAMP)", id, name, kind);
        }
        Integer projections = jdbc.queryForObject("select count(*) from business_organization_projections where organization_id = ?", Integer.class, id);
        if (projections == null || projections == 0)
            jdbc.update("insert into business_organization_projections (organization_id) values (?)", id);
        ensureMember(id, manager, "CLINIC_ADMIN");
    }

    public boolean isProjected(UUID id) {
        Integer count = jdbc.queryForObject("select count(*) from business_organization_projections where organization_id = ?", Integer.class, id);
        return count != null && count > 0;
    }

    @Transactional(transactionManager = "consultingTransactionManager", propagation = Propagation.REQUIRES_NEW)
    public void ensureCounselor(UUID clinicId, UUID counselorId) {
        ensureMember(clinicId, counselorId, "CLINICIAN");
    }

    @Transactional(transactionManager = "consultingTransactionManager", propagation = Propagation.REQUIRES_NEW)
    public void removeCounselor(UUID clinicId, UUID counselorId) {
        jdbc.update("update organization_members set is_active = false where org_id = ? and auth_user_id = ? and role = 'CLINICIAN'", clinicId, counselorId);
    }

    private void ensureMember(UUID organizationId, UUID userId, String role) {
        int changed = jdbc.update("update organization_members set is_active = true where org_id = ? and auth_user_id = ? and role = ?", organizationId, userId, role);
        if (changed == 0) jdbc.update("insert into organization_members (id, org_id, auth_user_id, role, is_active, joined_at) values (?, ?, ?, ?, true, CURRENT_TIMESTAMP)",
                UUID.randomUUID(), organizationId, userId, role);
    }
}
