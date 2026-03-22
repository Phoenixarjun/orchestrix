package com.orchestrix.bpo_service.domain.repository;

import com.orchestrix.bpo_service.domain.model.InteractionLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface InteractionLogRepository extends JpaRepository<InteractionLog, UUID> {
    List<InteractionLog> findByTicketIdOrderByCreatedAtDesc(UUID ticketId);
}