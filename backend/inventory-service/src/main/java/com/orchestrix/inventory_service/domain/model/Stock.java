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
    @Column(name = "product_id")
    private String productId; 

    @Column(nullable = false)
    private Integer quantity;

    @Version
    private Long version;
}
