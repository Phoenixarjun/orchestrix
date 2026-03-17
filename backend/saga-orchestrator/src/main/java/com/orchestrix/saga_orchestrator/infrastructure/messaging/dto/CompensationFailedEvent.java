package com.orchestrix.saga_orchestrator.infrastructure.messaging.dto;

public record CompensationFailedEvent(
        String orderId,
        String reason
) {}
