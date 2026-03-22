package com.orchestrix.saga_orchestrator.infrastructure.messaging.dto;

public record ManualOverrideCommand(
        String orderId,
        String agentId,
        String action,
        String reason
) {}