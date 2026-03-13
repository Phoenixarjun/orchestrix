package com.orchestrix.order_service.service.impl;


import com.orchestrix.order_service.domain.model.Cart;
import com.orchestrix.order_service.domain.repository.CartRepository;
import com.orchestrix.order_service.service.CartService;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
public class CartServiceImpl implements CartService {

    private final CartRepository cartRepository;

    public CartServiceImpl(CartRepository cartRepository) {
        this.cartRepository = cartRepository;
    }

    @Override
    public Cart getCart(String cartId) {
        Map<String, Integer> items = cartRepository.getCart(cartId);
        return new Cart(cartId, items);
    }

    @Override
    public void addItem(String cartId, String productId, int quantity) {
        cartRepository.addItemQuantity(cartId, productId, quantity);
    }

    @Override
    public void removeItem(String cartId, String productId) {
        cartRepository.removeItem(cartId, productId);
    }

    @Override
    public void clearCart(String cartId) {
        cartRepository.deleteCart(cartId);
    }

    @Override
    public void mergeGuestCart(String guestId, String userId) {
        String guestCartId = "guest:" + guestId;
        String userCartId = "user:" + userId;
        cartRepository.mergeCarts(guestCartId, userCartId);
    }
}