package com.orchestrix.order_service;

import com.orchestrix.order_service.domain.model.*;
import com.orchestrix.order_service.domain.repository.OrderRepository;
import com.orchestrix.order_service.domain.repository.OutboxEventRepository;
import com.orchestrix.order_service.domain.repository.ProductReferenceRepository;
import com.orchestrix.order_service.infrastructure.messaging.OutboxRelayWorker;
import com.orchestrix.order_service.infrastructure.messaging.ProductEventConsumer;
import com.orchestrix.order_service.infrastructure.messaging.SagaResultListener;
import com.orchestrix.order_service.service.CartService;
import com.orchestrix.order_service.service.impl.OrderServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.springframework.kafka.core.KafkaTemplate;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@SpringBootTest
@ActiveProfiles("test")
@Testcontainers
@Transactional // <--- FIX: This binds the transaction to the test thread, allowing synchronization inspection
class OrderServiceTransactionIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    OrderServiceImpl orderService;

    @Autowired
    OrderRepository orderRepository;

    @Autowired
    OutboxEventRepository outboxEventRepository;

    @Autowired
    ProductReferenceRepository productReferenceRepository;

    @MockitoBean
    CartService cartService;

    @MockitoBean
    KafkaTemplate<String, Object> kafkaTemplate;

    @MockitoBean
    ProductEventConsumer productEventConsumer;

    @MockitoBean
    SagaResultListener sagaResultListener;

    @MockitoBean
    OutboxRelayWorker outboxRelayWorker;

    private static final String USER_ID = "tx-test-user";
    private static final String CART_ID = "user:" + USER_ID;

    @BeforeEach
    void setUp() {
        orderRepository.deleteAll();
        outboxEventRepository.deleteAll();
        productReferenceRepository.deleteAll();
    }

    @Test
    @DisplayName("CartRepository.clearCart() must only be invoked after the PostgreSQL transaction commits successfully")
    void transactionCommit_CartClearedOnlyAfterPostgresCommit() {
        Map<String, Integer> cartItems = new HashMap<>();
        cartItems.put("tx-prod-001", 2);
        when(cartService.getCart(CART_ID)).thenReturn(new Cart(CART_ID, cartItems));

        ProductReference product = ProductReference.builder()
                .productId("tx-prod-001")
                .name("TX Test Product")
                .price(new BigDecimal("25.00"))
                .inStock(true)
                .build();
        productReferenceRepository.save(product);

        // Execute the service call. Since we are in a @Transactional test, the commit is deferred.
        Order order = orderService.checkout(USER_ID, "tx-idem-001", "tx-addr-001");

        boolean syncRegistered = TransactionSynchronizationManager.getSynchronizations().stream()
                .anyMatch(s -> s instanceof TransactionSynchronization);

        assertThat(syncRegistered)
                .as("A TransactionSynchronization must be registered before commit")
                .isTrue();

        verify(cartService, never()).clearCart(any());

        // Manually trigger the commit hook to verify behavior
        for (TransactionSynchronization sync : TransactionSynchronizationManager.getSynchronizations()) {
            sync.afterCommit();
        }

        verify(cartService).clearCart(eq(CART_ID));
    }

    @Test
    @DisplayName("OutboxEvent must be saved in the same PostgreSQL transaction as the Order")
    void checkout_OutboxEventPersistedInSameTransactionAsOrder() {
        Map<String, Integer> cartItems = new HashMap<>();
        cartItems.put("outbox-prod-001", 1);
        when(cartService.getCart(CART_ID)).thenReturn(new Cart(CART_ID, cartItems));

        ProductReference product = ProductReference.builder()
                .productId("outbox-prod-001")
                .name("Outbox Test Product")
                .price(new BigDecimal("10.00"))
                .inStock(true)
                .build();
        productReferenceRepository.save(product);

        Order order = orderService.checkout(USER_ID, "outbox-idem-001", "outbox-addr-001");

        assertThat(orderRepository.findById(order.getId())).isPresent();

        var outboxEvents = outboxEventRepository.findAll();
        assertThat(outboxEvents)
                .as("An OutboxEvent must be saved in the same transaction as the Order")
                .hasSize(1);

        OutboxEvent event = outboxEvents.get(0);
        assertThat(event.getAggregateId()).isEqualTo(order.getId());
        assertThat(event.getAggregateType()).isEqualTo("ORDER");
        assertThat(event.getEventType()).isEqualTo("ORDER_CREATED");
        assertThat(event.getPayload()).contains(order.getId());
        assertThat(event.isProcessed()).isFalse();
    }

    @Test
    @DisplayName("CartRepository.clearCart() must NOT be called when checkout fails and transaction rolls back")
    void rollback_CartClearMustNotBeCalledWhenTransactionRollsBack() {
        Map<String, Integer> cartItems = new HashMap<>();
        cartItems.put("unknown-product", 1);
        when(cartService.getCart(CART_ID)).thenReturn(new Cart(CART_ID, cartItems));

        try {
            orderService.checkout(USER_ID, "rollback-idem-001", "rollback-addr-001");
        } catch (Exception ignored) {
        }

        // Simulate the rollback hook
        TransactionSynchronizationManager.getSynchronizations()
                .forEach(s -> s.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK));

        verify(cartService, never()).clearCart(any());
    }
}