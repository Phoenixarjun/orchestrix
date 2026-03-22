package com.orchestrix.bpo_service.controller.dto;

import com.orchestrix.bpo_service.domain.model.enums.TicketCategory;
import com.orchestrix.bpo_service.domain.model.enums.TicketStatus;

import java.time.Instant;
import java.util.UUID;

public record TicketResponse(
        UUID id,
        String customerId,
        String orderId,
        TicketCategory category,
        TicketStatus status,
        String agentId,
        Instant createdAt
) {}