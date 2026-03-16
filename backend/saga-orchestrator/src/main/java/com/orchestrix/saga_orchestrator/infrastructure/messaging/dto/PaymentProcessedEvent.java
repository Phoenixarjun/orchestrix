package com.orchestrix.saga_orchestrator.infrastructure.messaging.dto;

public record PaymentProcessedEvent(
        String orderId,
        boolean success,
        String message
) {}