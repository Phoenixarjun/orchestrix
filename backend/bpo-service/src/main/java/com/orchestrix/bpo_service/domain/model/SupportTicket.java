package com.orchestrix.bpo_service.domain.model;

import com.orchestrix.bpo_service.domain.model.enums.TicketCategory;
import com.orchestrix.bpo_service.domain.model.enums.TicketStatus;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "support_tickets")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SupportTicket {

    @Id
    @org.hibernate.annotations.UuidGenerator(style = org.hibernate.annotations.UuidGenerator.Style.TIME)
    private UUID id;

    @Column(nullable = false, updatable = false)
    private String customerId;

    @Column(name = "order_id")
    private String orderId; // Optional, as some queries aren't related to an order

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TicketCategory category;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TicketStatus status;

    @Column(name = "agent_id")
    private String agentId; // Null if it is in the "NEW" pool

    @Column(columnDefinition = "TEXT")
    private String description;

    @CreationTimestamp
    @Column(updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    @Version
    @Builder.Default
    private Long version = 0L; // Optimistic locking for general updates
}