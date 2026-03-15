package com.orchestrix.saga_orchestrator.infrastructure.messaging.dto;

import java.math.BigDecimal;
import java.util.List;

public record OrderCreatedEvent(
        String orderId,
        String customerId,
        BigDecimal totalAmount,
        List<OrderItemDto> items
) {
}