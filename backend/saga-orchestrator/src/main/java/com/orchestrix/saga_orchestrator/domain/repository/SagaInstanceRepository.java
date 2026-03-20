package com.orchestrix.saga_orchestrator.domain.repository;

import com.orchestrix.saga_orchestrator.domain.model.SagaInstance;
import com.orchestrix.saga_orchestrator.domain.model.SagaStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface SagaInstanceRepository extends JpaRepository<SagaInstance, String> {

    // We will use this to find the Saga when Payment or Inventory replies!
    Optional<SagaInstance> findByOrderId(String orderId);

    /**
     * Returns orphaned sagas that are stuck in an active state and whose last update
     * timestamp predates the given threshold. Used by {@link com.orchestrix.saga_orchestrator.service.SagaTimeoutSweeper}
     * to avoid a full-table scan (findAll) followed by in-memory filtering.
     *
     * @param statuses  the set of "active" statuses that should still be watched
     * @param threshold the cutoff — sagas updated before this instant are considered stuck
     */
    @Query("SELECT s FROM SagaInstance s WHERE s.status IN :statuses " +
           "AND (s.updatedAt IS NOT NULL AND s.updatedAt < :threshold " +
           "OR  s.updatedAt IS NULL AND s.createdAt < :threshold)")
    List<SagaInstance> findStuckSagas(
            @Param("statuses") List<SagaStatus> statuses,
            @Param("threshold") Instant threshold
    );
}