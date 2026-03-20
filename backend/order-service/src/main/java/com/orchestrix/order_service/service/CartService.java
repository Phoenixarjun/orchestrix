package com.orchestrix.order_service.service;

import com.orchestrix.order_service.domain.model.Cart;

public interface CartService {
    Cart getCart(String cartId);
    void addItem(String cartId, String productId, int quantity);
    void updateItem(String cartId, String productId, int quantity);
    void removeItem(String cartId, String productId);
    void clearCart(String cartId);
    void mergeGuestCart(String guestCartId, String userCartId);
}
