package com.orchestrix.inventory_service.domain.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "stocks")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Stock {

    @Id
    private String productId; 

    @Column(nullable = false)
    private Integer quantity;

    /**
     * Optimistic Locking: Hibernate automatically checks this field
     * before every update to ensure no other service changed the stock
     * while we were processing.
     */
    @Version
    private Long version;
}