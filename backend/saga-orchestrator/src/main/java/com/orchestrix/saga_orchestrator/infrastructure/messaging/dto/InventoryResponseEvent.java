package com.orchestrix.saga_orchestrator.infrastructure.messaging.dto;

public record InventoryResponseEvent(
        String orderId,
        boolean success,
        String message
) {}