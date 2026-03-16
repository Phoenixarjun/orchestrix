package com.orchestrix.payment_service.domain.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "outbox_events")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class OutboxEvent {

    @Id
    private String id;

    @Column(nullable = false)
    private String aggregateId;  

    @Column(nullable = false)
    private String aggregateType;

    @Column(nullable = false)
    private String eventType;     

    @Column(nullable = false, columnDefinition = "TEXT")
    private String payload;     

    @Column(nullable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private boolean processed;

    @PrePersist
    public void prePersist() {
        if (this.id == null) this.id = UUID.randomUUID().toString();
        this.createdAt = Instant.now();
        this.processed = false;
    }
}