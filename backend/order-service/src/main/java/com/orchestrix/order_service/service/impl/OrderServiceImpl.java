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

        Optional<Order> existingOrder = orderRepository.findByIdempotencyKey(idempotencyKey);
        if (existingOrder.isPresent()) {
            return existingOrder.get();
        }

        String cartId = "user:" + userId;
        Cart cart = cartService.getCart(cartId);

        if (cart.items().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot checkout an empty cart");
        }

        Order order = Order.builder()
                .customerId(userId)
                .idempotencyKey(idempotencyKey)
                .status(OrderStatus.CREATED)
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
        Order savedOrder = orderRepository.save(order);

        cartService.clearCart(cartId);

        return savedOrder;
    }
}