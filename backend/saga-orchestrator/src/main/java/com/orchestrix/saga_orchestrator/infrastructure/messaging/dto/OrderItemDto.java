package com.orchestrix.saga_orchestrator.infrastructure.messaging.dto;

import java.math.BigDecimal;

public record OrderItemDto(
        String productId,
        Integer quantity,
        BigDecimal priceAtPurchase
) {
}