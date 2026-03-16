package com.orchestrix.order_service.infrastructure.messaging.dto;

public record SagaResultEvent(
        String orderId,
        String sagaStatus, // "COMPLETED" or "FAILED"
        String message
) {}