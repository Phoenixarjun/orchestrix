package com.orchestrix.order_service.controller;

import com.orchestrix.order_service.domain.dto.OrderItemResponse;
import com.orchestrix.order_service.domain.dto.OrderResponse;
import com.orchestrix.order_service.domain.model.Order;
import com.orchestrix.order_service.service.OrderService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping("/checkout")
    public ResponseEntity<OrderResponse> checkout(
            @RequestHeader("X-User-Id") String userId,
            @RequestHeader("X-Idempotency-Key") String idempotencyKey) {

        Order order = orderService.checkout(userId, idempotencyKey);
        OrderResponse response = mapToResponse(order);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    private OrderResponse mapToResponse(Order order) {
        List<OrderItemResponse> itemResponses = order.getItems().stream()
                .map(item -> new OrderItemResponse(
                        item.getProductId(),
                        item.getQuantity(),
                        item.getPriceAtPurchase()
                )).toList();

        return new OrderResponse(
                order.getId(),
                order.getCustomerId(),
                order.getTotalAmount(),
                order.getStatus(),
                order.getCreatedAt(),
                itemResponses
        );
    }
}