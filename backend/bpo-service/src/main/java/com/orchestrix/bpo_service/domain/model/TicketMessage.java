package com.orchestrix.bpo_service.domain.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

/**
 * Persists every real-time chat message exchanged within a support ticket session.
 * This entity provides the durable audit trail of human conversation
 * and serves as future context for AI summarization.
 */
@Entity
@Table(name = "ticket_messages", indexes = {
        // Primary access pattern: chronological chat history for a given ticket
        @Index(name = "idx_ticket_messages_ticket_id", columnList = "ticket_id, created_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TicketMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /**
     * FK to the parent SupportTicket. Stored as UUID string for portability.
     * Not mapped as a JPA @ManyToOne to avoid accidental N+1 loads.
     */
    @Column(name = "ticket_id", nullable = false, updatable = false)
    private UUID ticketId;

    /**
     * The userId of the sender (either the customer or a BPO agent).
     * Validated from the Principal/JWT on the Socket session.
     */
    @Column(name = "sender_id", nullable = false, updatable = false)
    private String senderId;

    /** Denormalized role at time of send to allow correct UI rendering without extra lookups. */
    @Column(name = "sender_role", nullable = false, updatable = false)
    private String senderRole;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String content;

    /** Server-side timestamp set at persistence time, not trusting client clock. */
    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Instant createdAt;
}
