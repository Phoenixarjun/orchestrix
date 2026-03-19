package com.orchestrix.order_service.infrastructure.messaging.dto;

import java.math.BigDecimal;
import java.util.List;

public record OrderCreatedEvent(
        String orderId,
        String customerId,
        String shippingAddressId,
        BigDecimal totalAmount,
        List<OrderItemEventDto> items
) {
}
