package com.orchestrix.bpo_service.domain.repository;

import com.orchestrix.bpo_service.domain.model.SupportTicket;
import com.orchestrix.bpo_service.domain.model.enums.TicketStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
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

    // ─── SLA Watchdog Query ────────────────────────────────────────────────────

    /**
     * Returns all NEW tickets whose creation time predates the SLA threshold.
     * Called every 60 seconds by SlaWatchdogService to detect SLA breaches.
     *
     * @param threshold Instant = now() minus the SLA window (e.g., 20 minutes ago)
     */
    @Query("SELECT t FROM SupportTicket t WHERE t.status = 'NEW' AND t.createdAt < :threshold")
    List<SupportTicket> findNeglectedTickets(@Param("threshold") Instant threshold);

    // ─── Smart Router Queries ──────────────────────────────────────────────────

    /**
     * From the provided set of online agent IDs, finds the one currently handling
     * the fewest ASSIGNED or IN_PROGRESS tickets. Returns only one result.
     *
     * <p>This is the core "least-busy" routing algorithm. It runs a single GROUP BY
     * aggregation in the DB, which is more efficient than fetching counts per agent.
     *
     * <p><b>Edge case:</b> If an online agent has ZERO active tickets, they will not
     * appear in this GROUP BY result. The caller (TicketServiceImpl) must handle this
     * by falling back to the first agent in the online set if this query returns empty.
     *
     * @param agentIds The live Set of online agent IDs from Redis.
     * @param statuses Active statuses to count against (ASSIGNED, IN_PROGRESS).
     */
    @Query("""
            SELECT t.agentId FROM SupportTicket t
            WHERE t.agentId IN :agentIds
              AND t.status IN :statuses
            GROUP BY t.agentId
            ORDER BY COUNT(t.id) ASC
            LIMIT 1
            """)
    Optional<String> findLeastBusyAgent(
            @Param("agentIds") Set<String> agentIds,
            @Param("statuses") List<TicketStatus> statuses
    );

    // ─── Standard Pagination Queries ──────────────────────────────────────────

    Page<SupportTicket> findByStatusOrderByCreatedAtAsc(TicketStatus status, Pageable pageable);
    Page<SupportTicket> findByCustomerIdOrderByCreatedAtDesc(String customerId, Pageable pageable);
    Page<SupportTicket> findByAgentIdOrderByUpdatedAtDesc(String agentId, Pageable pageable);
    Page<SupportTicket> findAllByOrderByUpdatedAtDesc(Pageable pageable);
}