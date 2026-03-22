package com.orchestrix.bpo_service.domain.repository;

import com.orchestrix.bpo_service.domain.model.SupportTicket;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface SupportTicketRepository extends JpaRepository<SupportTicket, UUID> {

    /**
     * Highly concurrent, DB-level queue polling.
     * Finds the oldest unassigned ticket and locks the row exclusively.
     * If another thread is locking the oldest ticket, it skips it and locks the second oldest.
     */
    @Query(value = """
            SELECT * FROM support_tickets 
            WHERE status = 'NEW' AND agent_id IS NULL 
            ORDER BY created_at ASC 
            LIMIT 1 
            FOR UPDATE SKIP LOCKED
            """, nativeQuery = true)
    Optional<SupportTicket> findNextAvailableTicketAndLock();

    Page<SupportTicket> findByStatusOrderByCreatedAtAsc(com.orchestrix.bpo_service.domain.model.enums.TicketStatus status, Pageable pageable);
    Page<SupportTicket> findByCustomerIdOrderByCreatedAtDesc(String customerId, Pageable pageable);

    Page<SupportTicket> findByAgentIdOrderByUpdatedAtDesc(String agentId, Pageable pageable);
    Page<SupportTicket> findAllByOrderByUpdatedAtDesc(Pageable pageable);
}