package com.orchestrix.order_service.domain.model;

import java.util.Map;

public record Cart(
        String id,
        Map<String, Integer> items
) {
    public Cart {
        items = Map.copyOf(items);
    }
}