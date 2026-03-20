package com.orchestrix.order_service;

import com.orchestrix.order_service.domain.model.Cart;
import com.orchestrix.order_service.domain.repository.CartRepository;
import com.orchestrix.order_service.service.impl.CartServiceImpl;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CartServiceImplTest {

    @Mock
    private CartRepository cartRepository;

    @InjectMocks
    private CartServiceImpl cartService;

    private static final String CART_ID = "user:test-user";
    private static final String GUEST_CART_ID = "guest:guest-abc";
    private static final String USER_CART_ID = "user:test-user";

    @Nested
    @DisplayName("getCart()")
    class GetCart {

        @Test
        @DisplayName("should return cart with items from repository")
        void shouldReturnCartWithItemsFromRepository() {
            Map<String, Integer> items = Map.of("prod-001", 3, "prod-002", 1);

            when(cartRepository.getCart(CART_ID)).thenReturn(items);

            Cart result = cartService.getCart(CART_ID);

            assertThat(result.id()).isEqualTo(CART_ID);
            assertThat(result.items()).hasSize(2);
            assertThat(result.items().get("prod-001")).isEqualTo(3);
            verify(cartRepository).getCart(CART_ID);
        }

        @Test
        @DisplayName("should return empty cart when repository returns empty map")
        void shouldReturnEmptyCartWhenRepositoryReturnsEmptyMap() {
            when(cartRepository.getCart(CART_ID)).thenReturn(Map.of());

            Cart result = cartService.getCart(CART_ID);

            assertThat(result.items()).isEmpty();
        }
    }

    @Nested
    @DisplayName("addItem()")
    class AddItem {

        @Test
        @DisplayName("should delegate to repository addItemQuantity")
        void shouldDelegateToRepositoryAddItemQuantity() {
            cartService.addItem(CART_ID, "prod-new", 5);

            verify(cartRepository).addItemQuantity(CART_ID, "prod-new", 5);
        }
    }

    @Nested
    @DisplayName("updateItem()")
    class UpdateItem {

        @Test
        @DisplayName("should remove item when quantity is zero or negative")
        void shouldRemoveItemWhenQuantityIsZeroOrNegative() {
            cartService.updateItem(CART_ID, "prod-to-remove", 0);

            verify(cartRepository).removeItem(CART_ID, "prod-to-remove");
            verify(cartRepository, never()).setItemQuantity(any(), any(), anyInt());
        }

        @Test
        @DisplayName("should remove item when quantity is negative")
        void shouldRemoveItemWhenQuantityIsNegative() {
            cartService.updateItem(CART_ID, "prod-negative", -5);

            verify(cartRepository).removeItem(CART_ID, "prod-negative");
        }

        @Test
        @DisplayName("should set item quantity when quantity is positive")
        void shouldSetItemQuantityWhenQuantityIsPositive() {
            cartService.updateItem(CART_ID, "prod-update", 10);

            verify(cartRepository).setItemQuantity(CART_ID, "prod-update", 10);
            verify(cartRepository, never()).removeItem(any(), any());
        }
    }

    @Nested
    @DisplayName("removeItem()")
    class RemoveItem {

        @Test
        @DisplayName("should delegate to repository removeItem")
        void shouldDelegateToRepositoryRemoveItem() {
            cartService.removeItem(CART_ID, "prod-remove");

            verify(cartRepository).removeItem(CART_ID, "prod-remove");
        }
    }

    @Nested
    @DisplayName("clearCart()")
    class ClearCart {

        @Test
        @DisplayName("should delegate to repository deleteCart")
        void shouldDelegateToRepositoryDeleteCart() {
            cartService.clearCart(CART_ID);

            verify(cartRepository).deleteCart(CART_ID);
        }
    }

    @Nested
    @DisplayName("mergeGuestCart()")
    class MergeGuestCart {

        @Test
        @DisplayName("should merge guest cart quantities into user cart using Integer::sum")
        void shouldMergeGuestCartQuantitiesIntoUserCart() {
            Map<String, Integer> guestItems = Map.of("prod-A", 3, "prod-B", 1);
            Map<String, Integer> userItems = new HashMap<>();
            userItems.put("prod-A", 2);
            userItems.put("prod-C", 5);

            when(cartRepository.getCart(GUEST_CART_ID)).thenReturn(guestItems);
            when(cartRepository.getCart(USER_CART_ID)).thenReturn(userItems);

            cartService.mergeGuestCart(GUEST_CART_ID, USER_CART_ID);

            verify(cartRepository).setItemQuantity(USER_CART_ID, "prod-A", 5);
            verify(cartRepository).setItemQuantity(USER_CART_ID, "prod-B", 1);
            verify(cartRepository).setItemQuantity(USER_CART_ID, "prod-C", 5);
            verify(cartRepository).deleteCart(GUEST_CART_ID);
        }

        @Test
        @DisplayName("should do nothing when guest cart is empty")
        void shouldDoNothingWhenGuestCartIsEmpty() {
            when(cartRepository.getCart(GUEST_CART_ID)).thenReturn(Map.of());

            cartService.mergeGuestCart(GUEST_CART_ID, USER_CART_ID);

            verify(cartRepository, never()).setItemQuantity(any(), any(), anyInt());
            verify(cartRepository, never()).deleteCart(any());
        }
    }
}
