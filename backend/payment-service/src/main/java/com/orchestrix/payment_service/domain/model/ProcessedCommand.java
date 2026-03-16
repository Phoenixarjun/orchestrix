package com.orchestrix.payment_service.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "processed_commands")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ProcessedCommand {
    
    @Id
    private String commandId; 

    @Column(nullable = false)
    private Instant processedAt;
}