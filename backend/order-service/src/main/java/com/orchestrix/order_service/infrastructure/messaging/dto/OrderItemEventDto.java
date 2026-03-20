package com.orchestrix.order_service.infrastructure.messaging.dto;

import java.math.BigDecimal;

public record OrderItemEventDto(
        String productId,
        Integer quantity,
        BigDecimal priceAtPurchase
) {
}