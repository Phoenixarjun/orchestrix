package com.orchestrix.order_service.service.impl;

import com.orchestrix.order_service.domain.model.Order;
import com.orchestrix.order_service.domain.model.OrderItem;
import com.orchestrix.order_service.domain.model.OrderStatus;
import com.orchestrix.order_service.domain.model.ProductReference;
import com.orchestrix.order_service.domain.repository.OrderRepository;
import com.orchestrix.order_service.domain.repository.ProductReferenceRepository;
import com.orchestrix.order_service.domain.model.Cart;
import com.orchestrix.order_service.service.CartService;
import com.orchestrix.order_service.service.OrderService;
import org.springframework.http.HttpStatus;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Optional;

@Service
public class OrderServiceImpl implements OrderService {

    private final OrderRepository orderRepository;
    private final CartService cartService;
    private final ProductReferenceRepository productReferenceRepository;

    public OrderServiceImpl(OrderRepository orderRepository,
                            CartService cartService,
                            ProductReferenceRepository productReferenceRepository) {
        this.orderRepository = orderRepository;
        this.cartService = cartService;
        this.productReferenceRepository = productReferenceRepository;
    }

    @Override
    @Transactional
    public Order checkout(String userId, String idempotencyKey) {
        // 1. High-level idempotency check (Read-only optimization)
        Optional<Order> existingOrder = orderRepository.findByIdempotencyKeyWithItems(idempotencyKey);
        if (existingOrder.isPresent()) {
            return existingOrder.get();
        }

        // 2. Fetch external state (Stateless Cart in Redis)
        // NOTE: In a high-traffic system, this should ideally be outside the @Transactional DB lock.
        // However, for code simplicity in this refactor, we keep it here but emphasize performance.
        String cartId = "user:" + userId;
        Cart cart = cartService.getCart(cartId);

        if (cart.items().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot checkout an empty cart");
        }

        // 3. Prepare Domain Entity
        Order order = Order.builder()
                .customerId(userId)
                .idempotencyKey(idempotencyKey)
                .status(OrderStatus.CREATED)
                .totalAmount(BigDecimal.ZERO)
                .build();

        BigDecimal totalAmount = BigDecimal.ZERO;

        for (Map.Entry<String, Integer> entry : cart.items().entrySet()) {
            String productId = entry.getKey();
            Integer quantity = entry.getValue();

            ProductReference product = productReferenceRepository.findById(productId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Product not found: " + productId));

            if (!product.isInStock()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Product is out of stock: " + product.getName());
            }

            BigDecimal lineTotal = product.getPrice().multiply(BigDecimal.valueOf(quantity));
            totalAmount = totalAmount.add(lineTotal);

            OrderItem orderItem = OrderItem.builder()
                    .productId(productId)
                    .quantity(quantity)
                    .priceAtPurchase(product.getPrice())
                    .build();

            order.addItem(orderItem);
        }

        order.setTotalAmount(totalAmount);

        try {
            // 4. Force Flush to catch Concurrency/Unique Constraint Violation immediately
            Order savedOrder = orderRepository.saveAndFlush(order);
            cartService.clearCart(cartId);
            return savedOrder;
        } catch (DataIntegrityViolationException e) {
            // 5. Atomic recovery: Another thread committed first, return the winner
            return orderRepository.findByIdempotencyKeyWithItems(idempotencyKey)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Idempotency conflict detected but record missing"));
        }
    }
}