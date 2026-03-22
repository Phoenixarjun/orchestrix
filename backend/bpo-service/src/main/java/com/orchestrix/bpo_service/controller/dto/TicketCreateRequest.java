package com.orchestrix.bpo_service.controller.dto;

import com.orchestrix.bpo_service.domain.model.enums.TicketCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record TicketCreateRequest(
        String orderId,
        @NotNull(message = "Category is required") TicketCategory category,
        @NotBlank(message = "Subject is required") String subject,
        @NotBlank(message = "Description is required") String description
) {}