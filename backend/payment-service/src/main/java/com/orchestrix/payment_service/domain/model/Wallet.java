package com.orchestrix.payment_service.domain.model;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;

@Entity
@Table(name = "wallets")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Wallet {

    @Id
    private String customerId; 

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal balance;

    @Version 
    private Long version;
}