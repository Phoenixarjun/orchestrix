package com.orchestrix.order_service.infrastructure.messaging.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record ProductEvent(
        String eventId,
        String eventType,
        Instant timestamp,
        String productId,
        String name,
        String brand,
        String category,
        BigDecimal price,
        boolean inStock,
        String imageUrl
) {
}