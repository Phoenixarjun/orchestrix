package com.orchestrix.bpo_service.service;

import com.orchestrix.bpo_service.domain.model.OutboxEvent;
import com.orchestrix.bpo_service.domain.model.SupportTicket;
import com.orchestrix.bpo_service.domain.model.enums.TicketStatus;
import com.orchestrix.bpo_service.domain.repository.OutboxEventRepository;
import com.orchestrix.bpo_service.domain.repository.SupportTicketRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

/**
 * The SLA Watchdog — a background guardian that scans for tickets that have
 * breached their Service Level Agreement (SLA) window.
 *
 * <p><b>Policy</b>: Any ticket with status=NEW that has not been claimed within
 * 20 minutes (configurable) is automatically escalated. Escalated tickets:
 * <ul>
 *   <li>Change status to {@link TicketStatus#ESCALATED}</li>
 *   <li>Have their agentId nulled (returned to the global escalated pool)</li>
 *   <li>Emit a {@code TicketEscalatedEvent} via the Transactional Outbox</li>
 * </ul>
 *
 * <p>Admins are expected to monitor the escalated pool and triage manually.
 * No admin is auto-assigned (per architectural directive).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SlaWatchdogService {

    private final SupportTicketRepository ticketRepository;
    private final OutboxEventRepository outboxEventRepository;
    private final TransactionTemplate transactionTemplate;

    @Value("${bpo.sla.threshold-minutes:20}")
    private int slaThresholdMinutes;

    /**
     * Runs every 60 seconds. Finds all SLA-breached tickets and escalates them
     * atomically within a single transaction per batch.
     *
     * <p><b>Idempotency</b>: Once a ticket is set to ESCALATED, it will no longer
     * match the query (which only selects NEW tickets), so re-runs are safe.
     */
    @Scheduled(fixedRate = 60_000)
    public void checkSlaBreaches() {
        Instant slaThreshold = Instant.now().minus(slaThresholdMinutes, ChronoUnit.MINUTES);

        log.info("[SLA_WATCHDOG] Running SLA check. Threshold: {} ({} min window).",
                slaThreshold, slaThresholdMinutes);

        List<SupportTicket> neglectedTickets = ticketRepository.findNeglectedTickets(slaThreshold);

        if (neglectedTickets.isEmpty()) {
            log.info("[SLA_WATCHDOG] No SLA breaches detected. All NEW tickets are within the {} min window.",
                    slaThresholdMinutes);
            return;
        }

        log.warn("[SLA_WATCHDOG] ⚠ {} SLA breach(es) detected! Escalating now...", neglectedTickets.size());

        for (SupportTicket ticket : neglectedTickets) {
            try {
                transactionTemplate.executeWithoutResult(status -> escalateTicket(ticket, slaThreshold));
            } catch (Throwable e) {
                log.error("[SLA_WATCHDOG] Failed to escalate ticket {}: {}", ticket.getId(), e.getMessage(), e);
            }
        }

        log.info("[SLA_WATCHDOG] Successfully escalated {} ticket(s).", neglectedTickets.size());
    }

    /**
     * Escalates a single ticket: updates its state and writes the Outbox event atomically.
     * Both writes occur within the TransactionTemplate context from checkSlaBreaches.
     */
    private void escalateTicket(SupportTicket ticket, Instant threshold) {
        String previousAgentId = ticket.getAgentId();
        long ageMinutes = ChronoUnit.MINUTES.between(ticket.getCreatedAt(), Instant.now());

        // Update ticket state: ESCALATED, unassigned, returned to pool
        ticket.setStatus(TicketStatus.ESCALATED);
        ticket.setAgentId(null); // Return to global escalated pool for Admin triage
        ticketRepository.save(ticket);

        // Build the event payload for downstream consumers (e.g., notification-service)
        Map<String, Object> eventPayload = Map.of(
                "ticketId", ticket.getId().toString(),
                "customerId", ticket.getCustomerId(),
                "category", ticket.getCategory().name(),
                "ageMinutes", ageMinutes,
                "previousAgentId", previousAgentId != null ? previousAgentId : "UNASSIGNED",
                "escalatedAt", Instant.now().toString(),
                "reason", "SLA_BREACH_" + slaThresholdMinutes + "_MINUTES"
        );

        // TRANSACTIONAL OUTBOX: Write event atomically with the ticket update
        outboxEventRepository.save(OutboxEvent.builder()
                .aggregateId(ticket.getId().toString())
                .aggregateType("bpo-sla-events")
                .eventType("TicketEscalatedEvent")
                .payload(toJson(eventPayload))
                .build());

        log.warn("[SLA_WATCHDOG] Ticket {} escalated. Age: {} min. Previous agent: '{}'. Outbox event written.",
                ticket.getId(), ageMinutes, previousAgentId != null ? previousAgentId : "NONE");
    }

    /**
     * Minimal JSON serializer for flat Map<String, Object> payloads.
     * Avoids injecting ObjectMapper — Spring Boot 4 uses tools.jackson (Jackson 3)
     * which has a different group ID from com.fasterxml.jackson (Jackson 2),
     * so we keep this service completely independent of any Jackson version.
     */
    private String toJson(Map<String, Object> payload) {
        StringBuilder sb = new StringBuilder("{");
        payload.forEach((k, v) -> {
            sb.append('"').append(k).append('"').append(':');
            if (v instanceof String s) {
                sb.append('"').append(s.replace("\\", "\\\\").replace("\"", "\\\"")).append('"');
            } else {
                sb.append(v);
            }
            sb.append(',');
        });
        // Remove trailing comma
        if (sb.charAt(sb.length() - 1) == ',') {
            sb.deleteCharAt(sb.length() - 1);
        }
        sb.append('}');
        return sb.toString();
    }
}
