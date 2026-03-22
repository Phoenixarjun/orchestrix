package com.orchestrix.bpo_service.infrastructure.messaging.dto;

public record ManualOverrideCommand(
        String orderId,
        String agentId,
        String action, // e.g., "FORCE_REFUND", "FORCE_CANCEL"
        String reason
) {}