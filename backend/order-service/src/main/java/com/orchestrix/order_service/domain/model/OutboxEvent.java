package com.orchestrix.order_service.domain.model;

import com.github.f4b6a3.uuid.UuidCreator;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "outbox_events")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OutboxEvent {

    @Id
    private String id;

    @Column(nullable = false)
    private String aggregateId; // The Order ID

    @Column(nullable = false)
    private String aggregateType; // e.g., "ORDER"

    @Column(nullable = false)
    private String eventType; // e.g., "ORDER_CREATED"

    @Column(nullable = false, columnDefinition = "TEXT")
    private String payload; // The JSON representation of the Order

    @Column(nullable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private boolean processed;

    @Builder.Default
    private Integer retryCount = 0;

    @Builder.Default
    private Boolean failed = false;

    @PrePersist
    public void prePersist() {
        if (this.id == null) {
            this.id = UuidCreator.getTimeOrderedEpoch().toString();
        }
        this.createdAt = Instant.now();
        this.processed = false;
        if (this.retryCount == null) {
            this.retryCount = 0;
        }
        if (this.failed == null) {
            this.failed = false;
        }
    }
}