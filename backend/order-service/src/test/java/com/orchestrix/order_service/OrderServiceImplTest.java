package com.orchestrix.order_service;

import com.orchestrix.order_service.domain.model.*;
import com.orchestrix.order_service.domain.repository.OrderRepository;
import com.orchestrix.order_service.domain.repository.OutboxEventRepository;
import com.orchestrix.order_service.domain.repository.ProductReferenceRepository;
import com.orchestrix.order_service.infrastructure.messaging.dto.OrderCreatedEvent;
import com.orchestrix.order_service.infrastructure.messaging.dto.OrderItemEventDto;
import com.orchestrix.order_service.service.CartService;
import com.orchestrix.order_service.service.impl.OrderServiceImpl;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderServiceImplTest {

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private CartService cartService;

    @Mock
    private ProductReferenceRepository productReferenceRepository;

    @Mock
    private OutboxEventRepository outboxEventRepository;

    @Mock
    private ObjectMapper objectMapper;

    @InjectMocks
    private OrderServiceImpl orderService;

    private static final String USER_ID = "user-123";
    private static final String IDEMPOTENCY_KEY = "idem-key-001";
    private static final String ADDRESS_ID = "addr-456";
    private static final String CART_ID = "user:" + USER_ID;

    private Cart buildCart(String... productQuantities) {
        Map<String, Integer> items = new java.util.HashMap<>();
        for (int i = 0; i < productQuantities.length; i += 2) {
            items.put(productQuantities[i], Integer.parseInt(productQuantities[i + 1]));
        }
        return new Cart(CART_ID, items);
    }

    @Nested
    @DisplayName("checkout()")
    class Checkout {

        @Test
        @DisplayName("should create order, save outbox event, and return cart items")
        void shouldCreateOrderAndOutboxEventOnHappyPath() throws Exception {
            Cart cart = buildCart("prod-001", "2", "prod-002", "1");
            ProductReference prod1 = ProductReference.builder()
                    .productId("prod-001").name("Widget").price(new BigDecimal("10.00")).inStock(true).build();
            ProductReference prod2 = ProductReference.builder()
                    .productId("prod-002").name("Gadget").price(new BigDecimal("25.00")).inStock(true).build();

            Order savedOrder = Order.builder()
                    .id("order-generated-id")
                    .customerId(USER_ID)
                    .idempotencyKey(IDEMPOTENCY_KEY)
                    .shippingAddressId(ADDRESS_ID)
                    .totalAmount(new BigDecimal("45.00"))
                    .status(OrderStatus.CREATED)
                    .build();
            savedOrder.addItem(OrderItem.builder()
                    .productId("prod-001").quantity(2).priceAtPurchase(new BigDecimal("10.00")).build());
            savedOrder.addItem(OrderItem.builder()
                    .productId("prod-002").quantity(1).priceAtPurchase(new BigDecimal("25.00")).build());

            when(orderRepository.findByIdempotencyKeyWithItems(IDEMPOTENCY_KEY)).thenReturn(Optional.empty());
            when(cartService.getCart(CART_ID)).thenReturn(cart);
            when(productReferenceRepository.findById("prod-001")).thenReturn(Optional.of(prod1));
            when(productReferenceRepository.findById("prod-002")).thenReturn(Optional.of(prod2));
            when(orderRepository.save(any(Order.class))).thenReturn(savedOrder);
            when(outboxEventRepository.save(any(OutboxEvent.class))).thenAnswer(inv -> inv.getArgument(0));
            when(objectMapper.writeValueAsString(any())).thenReturn("{\"orderId\":\"order-generated-id\"}");

            TransactionSynchronizationManager.initSynchronization();

            try {
                Order result = orderService.checkout(USER_ID, IDEMPOTENCY_KEY, ADDRESS_ID);

                assertThat(result.getId()).isEqualTo("order-generated-id");
                assertThat(result.getCustomerId()).isEqualTo(USER_ID);
                assertThat(result.getStatus()).isEqualTo(OrderStatus.CREATED);

                verify(outboxEventRepository).save(any(OutboxEvent.class));
                verify(orderRepository).flush();
                verify(outboxEventRepository).flush();

                ArgumentCaptor<Order> orderCaptor = ArgumentCaptor.forClass(Order.class);
                verify(orderRepository).save(orderCaptor.capture());
                assertThat(orderCaptor.getValue().getTotalAmount())
                        .isEqualByComparingTo(new BigDecimal("45.00"));
            } finally {
                TransactionSynchronizationManager.clearSynchronization();
            }
        }

        @Test
        @DisplayName("should throw 400 Bad Request when Redis cart is empty")
        void shouldThrowBadRequestWhenCartIsEmpty() {
            Cart emptyCart = new Cart(CART_ID, Map.of());

            when(orderRepository.findByIdempotencyKeyWithItems(IDEMPOTENCY_KEY)).thenReturn(Optional.empty());
            when(cartService.getCart(CART_ID)).thenReturn(emptyCart);

            assertThatThrownBy(() -> orderService.checkout(USER_ID, IDEMPOTENCY_KEY, ADDRESS_ID))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> {
                        ResponseStatusException rse = (ResponseStatusException) ex;
                        assertThat(rse.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
                        assertThat(rse.getReason()).contains("No valid products");
                    });

            verify(orderRepository, never()).save(any());
        }

        @Test
        @DisplayName("should return existing order for duplicate idempotency key")
        void shouldReturnExistingOrderForDuplicateIdempotencyKey() {
            Order existingOrder = Order.builder()
                    .id("existing-order-id")
                    .customerId(USER_ID)
                    .idempotencyKey(IDEMPOTENCY_KEY)
                    .shippingAddressId(ADDRESS_ID)
                    .totalAmount(new BigDecimal("99.99"))
                    .status(OrderStatus.CREATED)
                    .build();

            when(orderRepository.findByIdempotencyKeyWithItems(IDEMPOTENCY_KEY))
                    .thenReturn(Optional.of(existingOrder));

            Order result = orderService.checkout(USER_ID, IDEMPOTENCY_KEY, ADDRESS_ID);

            assertThat(result.getId()).isEqualTo("existing-order-id");
            verify(cartService, never()).getCart(any());
            verify(orderRepository, never()).save(any());
        }

        @Test
        @DisplayName("should throw 409 Conflict when product is out of stock")
        void shouldThrowConflictWhenProductOutOfStock() {
            Cart cart = buildCart("prod-oos", "1");
            ProductReference outOfStock = ProductReference.builder()
                    .productId("prod-oos").name("OutOfStock Item").price(new BigDecimal("50.00")).inStock(false).build();

            when(orderRepository.findByIdempotencyKeyWithItems(IDEMPOTENCY_KEY)).thenReturn(Optional.empty());
            when(cartService.getCart(CART_ID)).thenReturn(cart);
            when(productReferenceRepository.findById("prod-oos")).thenReturn(Optional.of(outOfStock));

            assertThatThrownBy(() -> orderService.checkout(USER_ID, IDEMPOTENCY_KEY, ADDRESS_ID))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> {
                        ResponseStatusException rse = (ResponseStatusException) ex;
                        assertThat(rse.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
                        assertThat(rse.getReason()).contains("out of stock");
                    });
        }

        @Test
        @DisplayName("should skip products not found in catalog")
        void shouldSkipProductsNotFoundInCatalog() throws Exception {
            Cart cart = buildCart("unknown-prod", "5", "valid-prod", "2");
            ProductReference validProd = ProductReference.builder()
                    .productId("valid-prod").name("Valid").price(new BigDecimal("15.00")).inStock(true).build();

            Order savedOrder = Order.builder()
                    .id("order-skip-id")
                    .customerId(USER_ID)
                    .idempotencyKey(IDEMPOTENCY_KEY)
                    .shippingAddressId(ADDRESS_ID)
                    .totalAmount(new BigDecimal("30.00"))
                    .status(OrderStatus.CREATED)
                    .build();
            savedOrder.addItem(OrderItem.builder()
                    .productId("valid-prod").quantity(2).priceAtPurchase(new BigDecimal("15.00")).build());

            when(orderRepository.findByIdempotencyKeyWithItems(IDEMPOTENCY_KEY)).thenReturn(Optional.empty());
            when(cartService.getCart(CART_ID)).thenReturn(cart);
            when(productReferenceRepository.findById("unknown-prod")).thenReturn(Optional.empty());
            when(productReferenceRepository.findById("valid-prod")).thenReturn(Optional.of(validProd));
            when(orderRepository.save(any(Order.class))).thenReturn(savedOrder);
            when(outboxEventRepository.save(any(OutboxEvent.class))).thenAnswer(inv -> inv.getArgument(0));
            when(objectMapper.writeValueAsString(any())).thenReturn("{\"orderId\":\"order-skip-id\"}");

            TransactionSynchronizationManager.initSynchronization();
            try {
                Order result = orderService.checkout(USER_ID, IDEMPOTENCY_KEY, ADDRESS_ID);

                assertThat(result.getItems()).hasSize(1);
                assertThat(result.getTotalAmount()).isEqualByComparingTo(new BigDecimal("30.00"));
            } finally {
                TransactionSynchronizationManager.clearSynchronization();
            }
        }

        @Test
        @DisplayName("should throw 400 when all cart products are not in catalog")
        void shouldThrowBadRequestWhenAllProductsMissingFromCatalog() {
            Cart cart = buildCart("unknown-prod-1", "2", "unknown-prod-2", "3");

            when(orderRepository.findByIdempotencyKeyWithItems(IDEMPOTENCY_KEY)).thenReturn(Optional.empty());
            when(cartService.getCart(CART_ID)).thenReturn(cart);
            when(productReferenceRepository.findById("unknown-prod-1")).thenReturn(Optional.empty());
            when(productReferenceRepository.findById("unknown-prod-2")).thenReturn(Optional.empty());

            assertThatThrownBy(() -> orderService.checkout(USER_ID, IDEMPOTENCY_KEY, ADDRESS_ID))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> {
                        ResponseStatusException rse = (ResponseStatusException) ex;
                        assertThat(rse.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
                    });
        }

        @Test
        @DisplayName("should return existing order when DataIntegrityViolationException occurs due to race condition")
        void shouldReturnExistingOrderOnDataIntegrityViolation() {
            Cart cart = buildCart("prod-001", "1");
            ProductReference prod = ProductReference.builder()
                    .productId("prod-001").name("P").price(new BigDecimal("5.00")).inStock(true).build();

            Order existingOrder = Order.builder()
                    .id("existing-race-order")
                    .customerId(USER_ID)
                    .idempotencyKey(IDEMPOTENCY_KEY)
                    .shippingAddressId(ADDRESS_ID)
                    .totalAmount(new BigDecimal("5.00"))
                    .status(OrderStatus.CREATED)
                    .build();

            when(orderRepository.findByIdempotencyKeyWithItems(IDEMPOTENCY_KEY))
                    .thenReturn(Optional.empty())
                    .thenReturn(Optional.of(existingOrder));
            when(cartService.getCart(CART_ID)).thenReturn(cart);
            when(productReferenceRepository.findById("prod-001")).thenReturn(Optional.of(prod));
            when(orderRepository.save(any(Order.class)))
                    .thenThrow(new org.springframework.dao.DataIntegrityViolationException("Duplicate key"));

            TransactionSynchronizationManager.initSynchronization();
            try {
                Order result = orderService.checkout(USER_ID, IDEMPOTENCY_KEY, ADDRESS_ID);

                assertThat(result.getId()).isEqualTo("existing-race-order");
            } finally {
                TransactionSynchronizationManager.clearSynchronization();
            }
        }

        @Test
        @DisplayName("should throw 500 when ObjectMapper writeValueAsString fails")
        void shouldThrow500WhenJsonSerializationFails() throws Exception {
            Cart cart = buildCart("prod-001", "1");
            ProductReference prod = ProductReference.builder()
                    .productId("prod-001").name("P").price(new BigDecimal("5.00")).inStock(true).build();

            Order savedOrder = Order.builder()
                    .id("order-json-fail")
                    .customerId(USER_ID)
                    .idempotencyKey(IDEMPOTENCY_KEY)
                    .shippingAddressId(ADDRESS_ID)
                    .totalAmount(new BigDecimal("5.00"))
                    .status(OrderStatus.CREATED)
                    .build();
            savedOrder.addItem(OrderItem.builder()
                    .productId("prod-001").quantity(1).priceAtPurchase(new BigDecimal("5.00")).build());

            when(orderRepository.findByIdempotencyKeyWithItems(IDEMPOTENCY_KEY)).thenReturn(Optional.empty());
            when(cartService.getCart(CART_ID)).thenReturn(cart);
            when(productReferenceRepository.findById("prod-001")).thenReturn(Optional.of(prod));
            when(orderRepository.save(any(Order.class))).thenReturn(savedOrder);
            when(objectMapper.writeValueAsString(any())).thenThrow(new RuntimeException("JSON serialization failed"));

            TransactionSynchronizationManager.initSynchronization();
            try {
                assertThatThrownBy(() -> orderService.checkout(USER_ID, IDEMPOTENCY_KEY, ADDRESS_ID))
                        .isInstanceOf(ResponseStatusException.class)
                        .satisfies(ex -> {
                            ResponseStatusException rse = (ResponseStatusException) ex;
                            assertThat(rse.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
                            assertThat(rse.getReason()).contains("Outbox creation failed");
                        });
            } finally {
                TransactionSynchronizationManager.clearSynchronization();
            }
        }

        @Test
        @DisplayName("should throw 500 when OutboxEventRepository save throws generic exception")
        void shouldThrow500WhenOutboxSaveFails() throws Exception {
            Cart cart = buildCart("prod-001", "1");
            ProductReference prod = ProductReference.builder()
                    .productId("prod-001").name("P").price(new BigDecimal("5.00")).inStock(true).build();

            Order savedOrder = Order.builder()
                    .id("order-outbox-fail")
                    .customerId(USER_ID)
                    .idempotencyKey(IDEMPOTENCY_KEY)
                    .shippingAddressId(ADDRESS_ID)
                    .totalAmount(new BigDecimal("5.00"))
                    .status(OrderStatus.CREATED)
                    .build();
            savedOrder.addItem(OrderItem.builder()
                    .productId("prod-001").quantity(1).priceAtPurchase(new BigDecimal("5.00")).build());

            when(orderRepository.findByIdempotencyKeyWithItems(IDEMPOTENCY_KEY)).thenReturn(Optional.empty());
            when(cartService.getCart(CART_ID)).thenReturn(cart);
            when(productReferenceRepository.findById("prod-001")).thenReturn(Optional.of(prod));
            when(orderRepository.save(any(Order.class))).thenReturn(savedOrder);
            when(outboxEventRepository.save(any(OutboxEvent.class)))
                    .thenThrow(new RuntimeException("Database connection lost"));

            TransactionSynchronizationManager.initSynchronization();
            try {
                assertThatThrownBy(() -> orderService.checkout(USER_ID, IDEMPOTENCY_KEY, ADDRESS_ID))
                        .isInstanceOf(ResponseStatusException.class)
                        .satisfies(ex -> {
                            ResponseStatusException rse = (ResponseStatusException) ex;
                            assertThat(rse.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
                        });
            } finally {
                TransactionSynchronizationManager.clearSynchronization();
            }
        }

        @Test
        @DisplayName("should register TransactionSynchronization to clear cart after commit")
        void shouldRegisterSynchronizationToClearCartAfterCommit() throws Exception {
            Cart cart = buildCart("prod-001", "1");
            ProductReference prod = ProductReference.builder()
                    .productId("prod-001").name("P").price(new BigDecimal("5.00")).inStock(true).build();

            Order savedOrder = Order.builder()
                    .id("order-sync-test")
                    .customerId(USER_ID)
                    .idempotencyKey(IDEMPOTENCY_KEY)
                    .shippingAddressId(ADDRESS_ID)
                    .totalAmount(new BigDecimal("5.00"))
                    .status(OrderStatus.CREATED)
                    .build();
            savedOrder.addItem(OrderItem.builder()
                    .productId("prod-001").quantity(1).priceAtPurchase(new BigDecimal("5.00")).build());

            when(orderRepository.findByIdempotencyKeyWithItems(IDEMPOTENCY_KEY)).thenReturn(Optional.empty());
            when(cartService.getCart(CART_ID)).thenReturn(cart);
            when(productReferenceRepository.findById("prod-001")).thenReturn(Optional.of(prod));
            when(orderRepository.save(any(Order.class))).thenReturn(savedOrder);
            when(outboxEventRepository.save(any(OutboxEvent.class))).thenAnswer(inv -> inv.getArgument(0));
            when(objectMapper.writeValueAsString(any())).thenReturn("{\"orderId\":\"order-sync-test\"}");

            TransactionSynchronizationManager.initSynchronization();

            try {
                orderService.checkout(USER_ID, IDEMPOTENCY_KEY, ADDRESS_ID);

                List<TransactionSynchronization> syncs = TransactionSynchronizationManager.getSynchronizations();
                assertThat(syncs)
                        .as("A TransactionSynchronization must be registered for afterCommit cart clear")
                        .hasSize(1);

                TransactionSynchronization sync = syncs.get(0);
                assertThat(sync).isNotNull();

                sync.afterCommit();

                verify(cartService).clearCart(CART_ID);
            } finally {
                TransactionSynchronizationManager.clearSynchronization();
            }
        }
    }

    @Nested
    @DisplayName("updateOrderStatus()")
    class UpdateOrderStatus {

        @Test
        @DisplayName("should update order status to target status")
        void shouldUpdateOrderStatusToTargetStatus() {
            Order order = Order.builder()
                    .id("order-001")
                    .customerId(USER_ID)
                    .idempotencyKey("idem")
                    .totalAmount(new BigDecimal("50.00"))
                    .status(OrderStatus.CREATED)
                    .build();

            when(orderRepository.findById("order-001")).thenReturn(Optional.of(order));
            when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

            orderService.updateOrderStatus("order-001", "CONFIRMED", "Payment received");

            assertThat(order.getStatus()).isEqualTo(OrderStatus.CONFIRMED);
            verify(orderRepository).save(order);
        }

        @Test
        @DisplayName("should not update when order is already in target status")
        void shouldNotUpdateWhenAlreadyInTargetStatus() {
            Order order = Order.builder()
                    .id("order-002")
                    .customerId(USER_ID)
                    .idempotencyKey("idem2")
                    .totalAmount(new BigDecimal("50.00"))
                    .status(OrderStatus.CANCELLED)
                    .build();

            when(orderRepository.findById("order-002")).thenReturn(Optional.of(order));

            orderService.updateOrderStatus("order-002", "CANCELLED", "duplicate cancel");

            verify(orderRepository, never()).save(any());
        }

        @Test
        @DisplayName("should throw 404 when order not found")
        void shouldThrow404WhenOrderNotFound() {
            when(orderRepository.findById("non-existent-order")).thenReturn(Optional.empty());

            assertThatThrownBy(() -> orderService.updateOrderStatus("non-existent-order", "CONFIRMED", "reason"))
                    .isInstanceOf(ResponseStatusException.class)
                    .satisfies(ex -> {
                        ResponseStatusException rse = (ResponseStatusException) ex;
                        assertThat(rse.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
                        assertThat(rse.getReason()).contains("Order not found");
                    });
        }

        @Test
        @DisplayName("should throw 400 when newStatus is invalid enum value")
        void shouldThrow400OnInvalidStatusEnum() {
            Order order = Order.builder()
                    .id("order-003")
                    .customerId(USER_ID)
                    .idempotencyKey("idem3")
                    .totalAmount(new BigDecimal("50.00"))
                    .status(OrderStatus.CREATED)
                    .build();

            when(orderRepository.findById("order-003")).thenReturn(Optional.of(order));

            assertThatThrownBy(() -> orderService.updateOrderStatus("order-003", "INVALID_STATUS", "reason"))
                    .isInstanceOf(IllegalArgumentException.class);
        }
    }
}
