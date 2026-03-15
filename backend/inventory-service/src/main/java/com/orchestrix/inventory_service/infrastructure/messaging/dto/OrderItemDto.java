package com.orchestrix.inventory_service.infrastructure.messaging.dto;

public record OrderItemDto(
        String productId,
        Integer quantity
) {}