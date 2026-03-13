package com.orchestrix.order_service.domain.dto;


import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

public record CartItemRequest(
        @NotBlank(message = "Product ID cannot be blank")
        String productId,

        @Min(value = 1, message = "Quantity must be at least 1")
        int quantity
) {
}