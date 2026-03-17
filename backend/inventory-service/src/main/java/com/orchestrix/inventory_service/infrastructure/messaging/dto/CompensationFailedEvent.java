package com.orchestrix.inventory_service.infrastructure.messaging.dto;

public record CompensationFailedEvent(
        String orderId,
        String reason
) {}
