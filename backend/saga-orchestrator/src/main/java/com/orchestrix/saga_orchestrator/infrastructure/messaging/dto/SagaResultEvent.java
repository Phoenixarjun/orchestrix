package com.orchestrix.saga_orchestrator.infrastructure.messaging.dto;

public record SagaResultEvent(
        String orderId,
        String sagaStatus, // "COMPLETED" or "FAILED"
        String message
) {}
