package com.orchestrix.saga_orchestrator.infrastructure.messaging.dto;

import java.util.List;

public record ReserveInventoryCommand(
        String orderId,
        List<OrderItemDto> items
) {
}