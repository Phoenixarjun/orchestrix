package com.orchestrix.order_service.service.impl;

import com.orchestrix.order_service.domain.model.Cart;
import com.orchestrix.order_service.domain.repository.CartRepository;
import com.orchestrix.order_service.service.CartService;
import org.springframework.stereotype.Service;

import java.util.HashMap;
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
    public void updateItem(String cartId, String productId, int quantity) {
        if (quantity <= 0) {
            cartRepository.removeItem(cartId, productId);
        } else {
            cartRepository.setItemQuantity(cartId, productId, quantity);
        }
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
    public void mergeGuestCart(String guestCartId, String userCartId) {
        Map<String, Integer> guestItems = cartRepository.getCart(guestCartId);
        
        if (guestItems.isEmpty()) {
            return;
        }

        Map<String, Integer> userItems = cartRepository.getCart(userCartId);
        Map<String, Integer> mergedItems = new HashMap<>(userItems);

        for (Map.Entry<String, Integer> entry : guestItems.entrySet()) {
            String productId = entry.getKey();
            int guestQuantity = entry.getValue();
            mergedItems.merge(productId, guestQuantity, Integer::sum);
        }

        for (Map.Entry<String, Integer> entry : mergedItems.entrySet()) {
            cartRepository.setItemQuantity(userCartId, entry.getKey(), entry.getValue());
        }

        cartRepository.deleteCart(guestCartId);
    }
}
