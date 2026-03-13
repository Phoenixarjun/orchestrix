package com.orchestrix.order_service.domain.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Entity
@Table(name = "product_references")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductReference {

    @Id
    private String productId;
    private String name;
    private BigDecimal price;
    private boolean inStock;
}