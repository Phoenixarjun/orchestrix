package com.orchestrix.order_service.domain.dto;

import com.orchestrix.order_service.domain.model.OrderItem;

import java.math.BigDecimal;

public record OrderItemResponse(
        String productId,
        Integer quantity,
        BigDecimal priceAtPurchase
) {
    public static OrderItemResponse fromEntity(OrderItem item) {
        return new OrderItemResponse(
                item.getProductId(),
                item.getQuantity(),
                item.getPriceAtPurchase()
        );
    }
}