package com.orchestrix.order_service.controller;

import com.orchestrix.order_service.domain.dto.CartItemRequest;
import com.orchestrix.order_service.domain.model.Cart;
import com.orchestrix.order_service.service.CartService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final CartService cartService;

    public CartController(CartService cartService) {
        this.cartService = cartService;
    }

    @GetMapping
    public ResponseEntity<Cart> getCart(
            @RequestHeader(value = "X-User-Id", required = false) String userId,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId) {

        String cartId = resolveCartId(userId, guestId);
        return ResponseEntity.ok(cartService.getCart(cartId));
    }

    @PostMapping
    public ResponseEntity<Void> syncCart(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "X-User-Id", required = false) String userId,
            @RequestBody CartSyncRequest request) {

        if (userId == null || userId.isBlank()) {
            return ResponseEntity.badRequest().build();
        }

        String userCartId = "user:" + userId;
        
        if (request.items() != null) {
            for (CartItemRequest item : request.items()) {
                cartService.addItem(userCartId, item.productId(), item.quantity());
            }
        }

        return ResponseEntity.ok().build();
    }

    @PostMapping("/items")
    public ResponseEntity<Void> addItemToCart(
            @RequestHeader(value = "X-User-Id", required = false) String userId,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId,
            @Valid @RequestBody CartItemRequest request) {

        String cartId = resolveCartId(userId, guestId);
        cartService.addItem(cartId, request.productId(), request.quantity());
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @PutMapping("/items/{productId}")
    public ResponseEntity<Void> updateItemQuantity(
            @RequestHeader(value = "X-User-Id", required = false) String userId,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId,
            @PathVariable String productId,
            @RequestParam("quantity") int quantity) {

        String cartId = resolveCartId(userId, guestId);
        cartService.updateItem(cartId, productId, quantity);
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/items/{productId}")
    public ResponseEntity<Void> removeItemFromCart(
            @RequestHeader(value = "X-User-Id", required = false) String userId,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId,
            @PathVariable String productId) {

        String cartId = resolveCartId(userId, guestId);
        cartService.removeItem(cartId, productId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/merge")
    public ResponseEntity<Void> mergeCart(
            @RequestHeader(value = "X-User-Id") String userId,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId,
            @RequestBody(required = false) CartSyncRequest request) {

        String userCartId = "user:" + userId;
        
        if (request != null && request.items() != null && !request.items().isEmpty()) {
            for (CartItemRequest item : request.items()) {
                cartService.addItem(userCartId, item.productId(), item.quantity());
            }
        }

        if (guestId != null && !guestId.isBlank()) {
            String guestCartId = "guest:" + guestId;
            cartService.mergeGuestCart(guestCartId, userCartId);
        }

        return ResponseEntity.ok().build();
    }

    @DeleteMapping
    public ResponseEntity<Void> clearCart(
            @RequestHeader(value = "X-User-Id", required = false) String userId,
            @RequestHeader(value = "X-Guest-Id", required = false) String guestId) {

        String cartId = resolveCartId(userId, guestId);
        cartService.clearCart(cartId);
        return ResponseEntity.noContent().build();
    }

    private String resolveCartId(String userId, String guestId) {
        if (userId != null && !userId.isBlank()) {
            return "user:" + userId;
        }
        if (guestId != null && !guestId.isBlank()) {
            return "guest:" + guestId;
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Missing User or Guest Identification");
    }

    public record CartSyncRequest(java.util.List<CartItemRequest> items) {}
}
