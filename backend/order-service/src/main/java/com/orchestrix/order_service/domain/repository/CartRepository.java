package com.orchestrix.order_service.domain.repository;

import java.util.Map;

public interface CartRepository {
    Map<String, Integer> getCart(String cartId);
    void addItemQuantity(String cartId, String productId, int quantity);
    void setItemQuantity(String cartId, String productId, int quantity);
    void removeItem(String cartId, String productId);
    void deleteCart(String cartId);
    void mergeCarts(String sourceCartId, String targetCartId);
}
