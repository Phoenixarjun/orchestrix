package com.orchestrix.inventory_service.infrastructure.messaging.dto;

public record InventoryReservedEvent(
        String orderId,
        boolean success,
        String message
) {}