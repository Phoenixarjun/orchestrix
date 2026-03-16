package com.orchestrix.payment_service.domain.model;

import com.github.f4b6a3.uuid.UuidCreator;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "transaction_ledger")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class TransactionLedger {

    @Id
    private String id;

    @Column(nullable = false)
    private String customerId;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false)
    private String transactionType; // "CREDIT" or "DEBIT"

    @Column(nullable = false)
    private String referenceId; // orderId or depositId

    @Column(nullable = false)
    private String status; // "SUCCESS" or "FAILED"

    @Column(nullable = false)
    private Instant createdAt;

    @PrePersist
    public void prePersist() {
        if (this.id == null) this.id = UuidCreator.getTimeOrderedEpoch().toString();
        if (this.createdAt == null) this.createdAt = Instant.now();
    }
}