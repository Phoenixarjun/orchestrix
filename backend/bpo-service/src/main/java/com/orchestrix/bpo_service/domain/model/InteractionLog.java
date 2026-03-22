package com.orchestrix.bpo_service.domain.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "interaction_logs")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InteractionLog {

    @Id
    @org.hibernate.annotations.UuidGenerator(style = org.hibernate.annotations.UuidGenerator.Style.TIME)
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID ticketId;

    @Column(nullable = false, updatable = false)
    private String agentId;

    @Column(nullable = false)
    private String actionTaken; // e.g., "CLAIMED_TICKET", "CALLED_CUSTOMER", "ISSUED_REFUND"

    @Column(columnDefinition = "TEXT")
    private String note;

    @CreationTimestamp
    @Column(updatable = false)
    private Instant createdAt;
}