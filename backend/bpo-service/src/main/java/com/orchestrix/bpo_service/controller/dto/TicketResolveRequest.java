package com.orchestrix.bpo_service.controller.dto;

import jakarta.validation.constraints.NotBlank;

public record TicketResolveRequest(
        @NotBlank(message = "Resolution note is required for the audit log")
        String resolutionNote,

        boolean issueRefund
) {}