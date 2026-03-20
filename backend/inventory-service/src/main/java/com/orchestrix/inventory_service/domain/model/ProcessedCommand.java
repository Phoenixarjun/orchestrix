package com.orchestrix.inventory_service.domain.model;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "processed_commands", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"command_id", "command_type"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProcessedCommand {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "command_id", nullable = false)
    private String commandId; // e.g., Order ID

    @Column(name = "command_type", nullable = false)
    private String commandType; // e.g., "RESERVE_INVENTORY"

    @Column(nullable = false, updatable = false)
    private Instant processedAt;

    @PrePersist
    public void prePersist() {
        this.processedAt = Instant.now();
    }
}
