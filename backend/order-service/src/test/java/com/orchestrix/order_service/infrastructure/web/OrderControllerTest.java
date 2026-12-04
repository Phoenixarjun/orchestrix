package com.orchestrix.order_service.infrastructure.web;

import com.orchestrix.order_service.controller.OrderController;
import com.orchestrix.order_service.domain.model.Order;
import com.orchestrix.order_service.domain.model.OrderItem;
import com.orchestrix.order_service.domain.model.OrderStatus;
import com.orchestrix.order_service.service.OrderService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(OrderController.class)
class OrderControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private OrderService orderService;

    private static final String CHECKOUT_URL = "/api/orders/checkout";
    private static final String USER_ID = "user-123";
    private static final String IDEMPOTENCY_KEY = "idem-key-001";
    private static final String ADDRESS_ID = "addr-456";

    @Nested
    @DisplayName("POST /api/orders/checkout")
    class Checkout {

        @Test
        @DisplayName("should return 401 when X-User-Id header is missing")
        void shouldReturn401WhenUserIdMissing() throws Exception {
            mockMvc.perform(post(CHECKOUT_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .header("X-Idempotency-Key", IDEMPOTENCY_KEY))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.detail").exists());
        }

        @Test
        @DisplayName("should return 401 when X-User-Id header is blank")
        void shouldReturn401WhenUserIdBlank() throws Exception {
            mockMvc.perform(post(CHECKOUT_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .header("X-User-Id", "   ")
                            .header("X-Idempotency-Key", IDEMPOTENCY_KEY))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.detail").exists());
        }

        @Test
        @DisplayName("should return 400 when X-Idempotency-Key header is missing")
        void shouldReturn400WhenIdempotencyKeyMissing() throws Exception {
            mockMvc.perform(post(CHECKOUT_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .header("X-User-Id", USER_ID))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").exists());
        }

        @Test
        @DisplayName("should return 400 when X-Idempotency-Key header is blank")
        void shouldReturn400WhenIdempotencyKeyBlank() throws Exception {
            mockMvc.perform(post(CHECKOUT_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .header("X-User-Id", USER_ID)
                            .header("X-Idempotency-Key", "   "))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.detail").exists());
        }

        @Test
        @DisplayName("should return 201 Created with valid request")
        void shouldReturn201WithValidRequest() throws Exception {
            Order order = Order.builder()
                    .id("order-uuid-001")
                    .customerId(USER_ID)
                    .idempotencyKey(IDEMPOTENCY_KEY)
                    .shippingAddressId(ADDRESS_ID)
                    .totalAmount(new BigDecimal("99.99"))
                    .status(OrderStatus.CREATED)
                    .build();
            order.addItem(OrderItem.builder()
                    .productId("prod-001")
                    .quantity(2)
                    .priceAtPurchase(new BigDecimal("49.99"))
                    .build());

            when(orderService.checkout(eq(USER_ID), eq(IDEMPOTENCY_KEY), eq(ADDRESS_ID)))
                    .thenReturn(order);

            mockMvc.perform(post(CHECKOUT_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .header("X-User-Id", USER_ID)
                            .header("X-Idempotency-Key", IDEMPOTENCY_KEY)
                            .content("{\"addressId\":\"addr-456\"}"))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.id").value("order-uuid-001"))
                    .andExpect(jsonPath("$.customerId").value(USER_ID))
                    .andExpect(jsonPath("$.status").value("CREATED"))
                    .andExpect(jsonPath("$.totalAmount").value(99.99))
                    .andExpect(jsonPath("$.items").isArray())
                    .andExpect(jsonPath("$.items[0].productId").value("prod-001"));
        }

        @Test
        @DisplayName("should return 201 when addressId is null")
        void shouldReturn201WhenAddressIdIsNull() throws Exception {
            Order order = Order.builder()
                    .id("order-uuid-002")
                    .customerId(USER_ID)
                    .idempotencyKey(IDEMPOTENCY_KEY)
                    .totalAmount(new BigDecimal("50.00"))
                    .status(OrderStatus.CREATED)
                    .build();

            when(orderService.checkout(eq(USER_ID), eq(IDEMPOTENCY_KEY), eq(null)))
                    .thenReturn(order);

            mockMvc.perform(post(CHECKOUT_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .header("X-User-Id", USER_ID)
                            .header("X-Idempotency-Key", IDEMPOTENCY_KEY))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.id").value("order-uuid-002"));
        }

        @Test
        @DisplayName("should return 201 when body is empty object {}")
        void shouldReturn201WhenBodyIsEmptyObject() throws Exception {
            Order order = Order.builder()
                    .id("order-uuid-003")
                    .customerId(USER_ID)
                    .idempotencyKey(IDEMPOTENCY_KEY)
                    .totalAmount(new BigDecimal("25.00"))
                    .status(OrderStatus.CREATED)
                    .build();

            when(orderService.checkout(eq(USER_ID), eq(IDEMPOTENCY_KEY), eq(null)))
                    .thenReturn(order);

            mockMvc.perform(post(CHECKOUT_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .header("X-User-Id", USER_ID)
                            .header("X-Idempotency-Key", IDEMPOTENCY_KEY)
                            .content("{}"))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.id").value("order-uuid-003"));
        }

        @Test
        @DisplayName("should return 500 when service throws exception")
        void shouldReturn500WhenServiceThrows() throws Exception {
            when(orderService.checkout(eq(USER_ID), eq(IDEMPOTENCY_KEY), any()))
                    .thenThrow(new org.springframework.web.server.ResponseStatusException(
                            org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR, "Database error"));

            mockMvc.perform(post(CHECKOUT_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .header("X-User-Id", USER_ID)
                            .header("X-Idempotency-Key", IDEMPOTENCY_KEY)
                            .content("{\"addressId\":\"addr-456\"}"))
                    .andExpect(status().is5xxServerError());
        }

        @Test
        @DisplayName("should return 401 when X-User-Id header is missing and X-Idempotency-Key is present")
        void shouldReturn401WhenUserIdMissingWithIdempotencyKeyPresent() throws Exception {
            mockMvc.perform(post(CHECKOUT_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .header("X-Idempotency-Key", IDEMPOTENCY_KEY))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.detail").exists());
        }

        @Test
        @DisplayName("should return 500 when service throws DataIntegrityViolationException")
        void shouldReturn500WhenDataIntegrityViolation() throws Exception {
            when(orderService.checkout(eq(USER_ID), eq(IDEMPOTENCY_KEY), any()))
                    .thenThrow(new org.springframework.dao.DataIntegrityViolationException("Duplicate key"));

            mockMvc.perform(post(CHECKOUT_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .header("X-User-Id", USER_ID)
                            .header("X-Idempotency-Key", IDEMPOTENCY_KEY)
                            .content("{\"addressId\":\"addr-456\"}"))
                    .andExpect(status().is5xxServerError());
        }
    }

    @Nested
    @DisplayName("GET /api/orders")
    class OrderHistory {

        @Test
        @DisplayName("should return 401 when X-User-Id header is missing")
        void shouldReturn401WhenUserIdMissing() throws Exception {
            mockMvc.perform(get("/api/orders"))
                    .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("should return customer orders")
        void shouldReturnCustomerOrders() throws Exception {
            Order order = Order.builder()
                    .id("order-uuid-100")
                    .customerId(USER_ID)
                    .idempotencyKey(IDEMPOTENCY_KEY)
                    .totalAmount(new BigDecimal("120.00"))
                    .status(OrderStatus.CONFIRMED)
                    .build();

            when(orderService.getOrdersForCustomer(USER_ID)).thenReturn(java.util.List.of(order));

            mockMvc.perform(get("/api/orders").header("X-User-Id", USER_ID))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[0].id").value("order-uuid-100"))
                    .andExpect(jsonPath("$[0].status").value("CONFIRMED"));
        }

        @Test
        @DisplayName("should return single order by ID for owner")
        void shouldReturnOrderById() throws Exception {
            Order order = Order.builder()
                    .id("order-uuid-101")
                    .customerId(USER_ID)
                    .idempotencyKey(IDEMPOTENCY_KEY)
                    .totalAmount(new BigDecimal("50.00"))
                    .status(OrderStatus.CREATED)
                    .build();

            when(orderService.getOrderById("order-uuid-101", USER_ID, "ROLE_CUSTOMER"))
                    .thenReturn(order);

            mockMvc.perform(get("/api/orders/order-uuid-101")
                            .header("X-User-Id", USER_ID)
                            .header("X-User-Role", "ROLE_CUSTOMER"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.id").value("order-uuid-101"));
        }
    }
}
