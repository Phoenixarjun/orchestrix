package com.orchestrix.payment_service.domain.repository;

import com.orchestrix.payment_service.domain.model.OutboxEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface OutboxEventRepository extends JpaRepository<OutboxEvent, String> {

    /**
     * FAANG Pattern: High-concurrency polling.
     * SKIP LOCKED ensures that multiple worker pods don't fight over the same rows.
     * LIMIT 50 keeps transactions small and fast.
     */
    @Query(value = "SELECT * FROM outbox_events WHERE processed = false ORDER BY created_at ASC FOR UPDATE SKIP LOCKED LIMIT 50", nativeQuery = true)
    List<OutboxEvent> findUnprocessedEventsForUpdate();
}