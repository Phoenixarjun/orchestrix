package com.orchestrix.order_service.infrastructure.messaging.dto;

import java.math.BigDecimal;
import java.util.List;

public record OrderCreatedEvent(
        String orderId,
        String customerId,
        BigDecimal totalAmount,
        List<OrderItemEventDto> items // Add this!
) {
}