package com.orchestrix.inventory_service.infrastructure.messaging.dto;

import java.util.List;

public record ReserveInventoryCommand(
        String orderId,
        List<OrderItemDto> items
) {}