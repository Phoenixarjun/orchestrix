package com.orchestrix.order_service.service.impl;

import com.orchestrix.order_service.domain.model.*;
import com.orchestrix.order_service.domain.repository.OrderRepository;
import com.orchestrix.order_service.domain.repository.OutboxEventRepository;
import com.orchestrix.order_service.domain.repository.ProductReferenceRepository;
import com.orchestrix.order_service.infrastructure.messaging.dto.OrderCreatedEvent;
import com.orchestrix.order_service.infrastructure.messaging.dto.OrderItemEventDto;
import com.orchestrix.order_service.service.CartService;
import com.orchestrix.order_service.service.OrderService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class OrderServiceImpl implements OrderService {

    private final OrderRepository orderRepository;
    private final CartService cartService;
    private final ProductReferenceRepository productReferenceRepository;
    private final OutboxEventRepository outboxEventRepository;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public Order checkout(String userId, String idempotencyKey) {
        Optional<Order> existingOrder = orderRepository.findByIdempotencyKeyWithItems(idempotencyKey);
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
                .totalAmount(BigDecimal.ZERO)
                .build();

        BigDecimal totalAmount = BigDecimal.ZERO;

        for (Map.Entry<String, Integer> entry : cart.items().entrySet()) {
            ProductReference product = productReferenceRepository.findById(entry.getKey())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Product not found"));

            if (!product.isInStock()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Product out of stock: " + product.getName());
            }

            totalAmount = totalAmount.add(product.getPrice().multiply(BigDecimal.valueOf(entry.getValue())));

            order.addItem(OrderItem.builder()
                    .productId(entry.getKey())
                    .quantity(entry.getValue())
                    .priceAtPurchase(product.getPrice())
                    .build());
        }
        order.setTotalAmount(totalAmount);

        try {
            Order savedOrder = orderRepository.save(order);

            // Map internal Items to the Event DTO
            List<OrderItemEventDto> eventItems = savedOrder.getItems().stream()
                    .map(item -> new OrderItemEventDto(item.getProductId(), item.getQuantity(), item.getPriceAtPurchase()))
                    .collect(Collectors.toList());

            // Build the Payload
            OrderCreatedEvent eventPayload = new OrderCreatedEvent(
                    savedOrder.getId(),
                    savedOrder.getCustomerId(),
                    savedOrder.getTotalAmount(),
                    eventItems
            );

            String jsonPayload = objectMapper.writeValueAsString(eventPayload);

            outboxEventRepository.save(OutboxEvent.builder()
                    .aggregateId(savedOrder.getId())
                    .aggregateType("ORDER")
                    .eventType("ORDER_CREATED")
                    .payload(jsonPayload)
                    .build());

            String traceId = org.slf4j.MDC.get("traceId");
            if (traceId == null) traceId = "SYSTEM";
            log.info("[SAGA-TRACE-{}] [ORDER_SVC] | action=\"create_order\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Order saved and OutboxEvent created\"", traceId, savedOrder.getId());
            
            orderRepository.flush();
            outboxEventRepository.flush();
            cartService.clearCart(cartId);

            return savedOrder;

        } catch (DataIntegrityViolationException e) {
            return orderRepository.findByIdempotencyKeyWithItems(idempotencyKey)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Concurrency conflict"));
        } catch (Exception e) {
            String traceId = org.slf4j.MDC.get("traceId");
            if (traceId == null) traceId = "SYSTEM";
            log.error("[SAGA-TRACE-{}] [ORDER_SVC] | action=\"create_order\" entity=\"Order\" status=\"FAILURE\" error_type=\"{}\" message=\"{}\"", traceId, e.getClass().getSimpleName(), e.getMessage());
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Outbox creation failed", e);
        }
    }
    @Override
    @Transactional
    public void updateOrderStatus(String orderId, String newStatus, String reason) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found: " + orderId));

        OrderStatus targetStatus = OrderStatus.valueOf(newStatus);

        if (order.getStatus() == targetStatus) {
            log.warn("[ORDER_SVC] [STATUS_UPDATE] | action=\"update_order_status\" entity=\"Order\" entity_id=\"{}\" status=\"SKIPPED\" message=\"Order already in status {}\"", orderId, newStatus);
            return;
        }

        order.setStatus(targetStatus);
        orderRepository.save(order);

        String traceId = org.slf4j.MDC.get("traceId");
        if (traceId == null) traceId = "SYSTEM";

        log.info("[SAGA-TRACE-{}] [ORDER_SVC] | action=\"update_order_status\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Status changed to {}. Reason: {}\"",
                traceId, orderId, newStatus, reason);

        if (targetStatus == OrderStatus.CANCELLED) {
            try {
                // Format the payload to match what the Inventory Service expects
                List<OrderItemEventDto> eventItems = order.getItems().stream()
                        .map(item -> new OrderItemEventDto(item.getProductId(), item.getQuantity(), item.getPriceAtPurchase()))
                        .collect(Collectors.toList());

                OrderCreatedEvent rollbackPayload = new OrderCreatedEvent(
                        order.getId(), order.getCustomerId(), order.getTotalAmount(), eventItems
                );

                // Save to Outbox targeting the "inventory-rollbacks" Kafka topic
                outboxEventRepository.save(OutboxEvent.builder()
                        .aggregateId(order.getId())
                        .aggregateType("inventory-rollbacks") // Important: Target Topic
                        .eventType("RELEASE_INVENTORY")
                        .payload(objectMapper.writeValueAsString(rollbackPayload))
                        .build());

                log.info("[SAGA-TRACE-{}] [ORDER_SVC] [COMPENSATION] | action=\"dispatch_rollback\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Release command sent to outbox\"", traceId, orderId);
            } catch (Exception e) {
                log.error("[SAGA-TRACE-{}] [ORDER_SVC] [COMPENSATION] | action=\"dispatch_rollback\" entity=\"Order\" entity_id=\"{}\" status=\"FAILURE\" message=\"{}\"", traceId, orderId, e.getMessage());
            }
        }
    }
}