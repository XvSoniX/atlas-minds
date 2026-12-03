package ir.atlasminds.monolith.modules.consulting.persistence.repository;

import ir.atlasminds.monolith.modules.consulting.persistence.entity.ItemReview;
import ir.atlasminds.monolith.modules.consulting.domain.enums.ReviewKind;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ItemReviewRepository extends JpaRepository<ItemReview, UUID> {

    Optional<ItemReview> findByReviewerUserIdAndKindAndTargetIdAndTargetVersion(
            UUID reviewerUserId, ReviewKind kind, String targetId, String targetVersion
    );
    Optional<ItemReview> findByOrgIdAndReviewerUserIdAndKindAndTargetIdAndTargetVersion(
            UUID orgId, UUID reviewerUserId, ReviewKind kind, String targetId, String targetVersion
    );

    List<ItemReview> findByTargetIdAndTargetVersion(String targetId, String targetVersion);

    List<ItemReview> findByTargetId(String targetId);
    List<ItemReview> findByOrgIdAndKind(UUID orgId, ReviewKind kind);
}
