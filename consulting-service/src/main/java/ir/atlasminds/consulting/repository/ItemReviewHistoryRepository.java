package ir.atlasminds.consulting.repository;

import ir.atlasminds.consulting.domain.entity.ItemReviewHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ItemReviewHistoryRepository extends JpaRepository<ItemReviewHistory, UUID> {

    List<ItemReviewHistory> findByReviewIdOrderByRevisionDesc(UUID reviewId);
}
