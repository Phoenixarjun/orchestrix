package com.orchestrix.order_service.domain.dto;

import java.math.BigDecimal;

public record OrderItemResponse(
        String productId,
        Integer quantity,
        BigDecimal priceAtPurchase
) {
}