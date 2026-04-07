package com.orchestrix.order_service.infrastructure.web;

import com.orchestrix.order_service.controller.CartController;
import com.orchestrix.order_service.domain.model.Cart;
import com.orchestrix.order_service.service.CartService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;

import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(CartController.class)
class CartControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CartService cartService;

    private static final String CART_URL = "/api/cart";

    @Nested
    @DisplayName("GET /api/cart")
    class GetCart {

        @Test
        @DisplayName("should return 400 when both X-User-Id and X-Guest-Id are missing")
        void shouldReturn400WhenNoIdentification() throws Exception {
            mockMvc.perform(get(CART_URL))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("should return 200 with cart items when X-User-Id is provided")
        void shouldReturn200WithCartForUserId() throws Exception {
            Cart cart = new Cart("user:user-123", Map.of("prod-001", 2, "prod-002", 1));

            when(cartService.getCart("user:user-123")).thenReturn(cart);

            mockMvc.perform(get(CART_URL)
                            .header("X-User-Id", "user-123"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.id").value("user:user-123"))
                    .andExpect(jsonPath("$.items.prod-001").value(2))
                    .andExpect(jsonPath("$.items.prod-002").value(1));
        }

        @Test
        @DisplayName("should return 200 with cart items when X-Guest-Id is provided")
        void shouldReturn200WithCartForGuestId() throws Exception {
            Cart cart = new Cart("guest:guest-abc", Map.of("prod-003", 5));

            when(cartService.getCart("guest:guest-abc")).thenReturn(cart);

            mockMvc.perform(get(CART_URL)
                            .header("X-Guest-Id", "guest-abc"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.id").value("guest:guest-abc"))
                    .andExpect(jsonPath("$.items.prod-003").value(5));
        }
    }

    @Nested
    @DisplayName("POST /api/cart/items")
    class AddItem {

        @Test
        @DisplayName("should return 201 when item added successfully")
        void shouldReturn201WhenItemAdded() throws Exception {
            doNothing().when(cartService).addItem(anyString(), anyString(), anyInt());

            mockMvc.perform(post(CART_URL + "/items")
                            .header("X-User-Id", "user-123")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"productId\":\"prod-new\",\"quantity\":3}"))
                    .andExpect(status().isCreated());
        }

        @Test
        @DisplayName("should return 400 when both X-User-Id and X-Guest-Id are missing")
        void shouldReturn400WhenNoIdentification() throws Exception {
            mockMvc.perform(post(CART_URL + "/items")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"productId\":\"prod-new\",\"quantity\":3}"))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("should return 400 when X-User-Id is blank")
        void shouldReturn400WhenUserIdBlank() throws Exception {
            mockMvc.perform(post(CART_URL + "/items")
                            .header("X-User-Id", "   ")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"productId\":\"prod-new\",\"quantity\":3}"))
                    .andExpect(status().isBadRequest());
        }
    }

    @Nested
    @DisplayName("PUT /api/cart/items/{productId}")
    class UpdateItem {

        @Test
        @DisplayName("should return 200 when item quantity updated")
        void shouldReturn200WhenItemUpdated() throws Exception {
            doNothing().when(cartService).updateItem(anyString(), anyString(), anyInt());

            mockMvc.perform(put(CART_URL + "/items/prod-001")
                            .header("X-User-Id", "user-123")
                            .param("quantity", "10"))
                    .andExpect(status().isOk());
        }

        @Test
        @DisplayName("should return 400 when both X-User-Id and X-Guest-Id are missing")
        void shouldReturn400WhenNoIdentification() throws Exception {
            mockMvc.perform(put(CART_URL + "/items/prod-001")
                            .param("quantity", "10"))
                    .andExpect(status().isBadRequest());
        }
    }

    @Nested
    @DisplayName("DELETE /api/cart/items/{productId}")
    class RemoveItem {

        @Test
        @DisplayName("should return 204 when item removed")
        void shouldReturn204WhenItemRemoved() throws Exception {
            doNothing().when(cartService).removeItem(anyString(), anyString());

            mockMvc.perform(delete(CART_URL + "/items/prod-001")
                            .header("X-User-Id", "user-123"))
                    .andExpect(status().isNoContent());
        }

        @Test
        @DisplayName("should return 400 when both X-User-Id and X-Guest-Id are missing")
        void shouldReturn400WhenNoIdentification() throws Exception {
            mockMvc.perform(delete(CART_URL + "/items/prod-001"))
                    .andExpect(status().isBadRequest());
        }
    }

    @Nested
    @DisplayName("POST /api/cart/merge")
    class MergeCart {

        @Test
        @DisplayName("should return 200 when cart merged successfully")
        void shouldReturn200WhenCartMerged() throws Exception {
            doNothing().when(cartService).addItem(anyString(), anyString(), anyInt());
            doNothing().when(cartService).mergeGuestCart(anyString(), anyString());

            mockMvc.perform(post(CART_URL + "/merge")
                            .header("X-User-Id", "user-123")
                            .header("X-Guest-Id", "guest-abc")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"items\":[{\"productId\":\"prod-001\",\"quantity\":2}]}"))
                    .andExpect(status().isOk());
        }

        @Test
        @DisplayName("should return 500 when X-User-Id header is missing")
        void shouldReturn500WhenUserIdMissing() throws Exception {
            mockMvc.perform(post(CART_URL + "/merge")
                            .header("X-Guest-Id", "guest-abc")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"items\":[{\"productId\":\"prod-001\",\"quantity\":2}]}"))
                    .andExpect(status().is5xxServerError());
        }
    }

    @Nested
    @DisplayName("DELETE /api/cart")
    class ClearCart {

        @Test
        @DisplayName("should return 204 when cart cleared")
        void shouldReturn204WhenCartCleared() throws Exception {
            doNothing().when(cartService).clearCart(anyString());

            mockMvc.perform(delete(CART_URL)
                            .header("X-User-Id", "user-123"))
                    .andExpect(status().isNoContent());
        }

        @Test
        @DisplayName("should return 400 when both X-User-Id and X-Guest-Id are missing")
        void shouldReturn400WhenNoIdentification() throws Exception {
            mockMvc.perform(delete(CART_URL))
                    .andExpect(status().isBadRequest());
        }
    }

    @Nested
    @DisplayName("POST /api/cart (sync)")
    class SyncCart {

        @Test
        @DisplayName("should return 400 when X-User-Id header is missing")
        void shouldReturn400WhenUserIdMissing() throws Exception {
            mockMvc.perform(post(CART_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"items\":[{\"productId\":\"prod-001\",\"quantity\":2}]}"))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("should return 400 when X-User-Id is blank")
        void shouldReturn400WhenUserIdBlank() throws Exception {
            mockMvc.perform(post(CART_URL)
                            .header("X-User-Id", "   ")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"items\":[{\"productId\":\"prod-001\",\"quantity\":2}]}"))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("should return 200 when request body is empty JSON object (no validation on sync)")
        void shouldReturn200WhenBodyIsEmptyObject() throws Exception {
            mockMvc.perform(post(CART_URL)
                            .header("X-User-Id", "user-123")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{}"))
                    .andExpect(status().isOk());
        }
    }

    @Nested
    @DisplayName("POST /api/cart/items validation")
    class AddItemValidation {

        @Test
        @DisplayName("should return 500 when productId is blank in request body")
        void shouldReturn500WhenProductIdBlank() throws Exception {
            mockMvc.perform(post(CART_URL + "/items")
                            .header("X-User-Id", "user-123")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"productId\":\"\",\"quantity\":3}"))
                    .andExpect(status().is5xxServerError());
        }

        @Test
        @DisplayName("should return 500 when productId is null in request body")
        void shouldReturn500WhenProductIdNull() throws Exception {
            mockMvc.perform(post(CART_URL + "/items")
                            .header("X-User-Id", "user-123")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"productId\":null,\"quantity\":3}"))
                    .andExpect(status().is5xxServerError());
        }

        @Test
        @DisplayName("should return 500 when quantity is zero")
        void shouldReturn500WhenQuantityZero() throws Exception {
            mockMvc.perform(post(CART_URL + "/items")
                            .header("X-User-Id", "user-123")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"productId\":\"prod-001\",\"quantity\":0}"))
                    .andExpect(status().is5xxServerError());
        }

        @Test
        @DisplayName("should return 500 when quantity is negative")
        void shouldReturn500WhenQuantityNegative() throws Exception {
            mockMvc.perform(post(CART_URL + "/items")
                            .header("X-User-Id", "user-123")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"productId\":\"prod-001\",\"quantity\":-5}"))
                    .andExpect(status().is5xxServerError());
        }

        @Test
        @DisplayName("should return 500 when request body is malformed JSON")
        void shouldReturn500WhenMalformedJson() throws Exception {
            mockMvc.perform(post(CART_URL + "/items")
                            .header("X-User-Id", "user-123")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{invalid json}"))
                    .andExpect(status().is5xxServerError());
        }
    }
}
