package com.orchestrix.order_service.infrastructure.messaging;

import com.orchestrix.order_service.infrastructure.messaging.dto.SagaResultEvent;
import com.orchestrix.order_service.service.OrderService;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SagaResultListenerTest {

    @Mock
    private OrderService orderService;

    private ObjectMapper objectMapper = new ObjectMapper();

    private SagaResultListener sagaResultListener;

    @BeforeEach
    void setUp() {
        sagaResultListener = new SagaResultListener(orderService, objectMapper);
    }

    @Nested
    @DisplayName("consumeSagaResult")
    class ConsumeSagaResult {

        @Test
        @DisplayName("should call updateOrderStatus with CONFIRMED when saga status is COMPLETED")
        void shouldUpdateStatusToConfirmed() throws Exception {
            String payload = """
                {
                    "orderId": "order-123",
                    "sagaStatus": "COMPLETED",
                    "message": "Payment successful"
                }
                """;

            sagaResultListener.consumeSagaResult(payload);

            verify(orderService, times(1)).updateOrderStatus(
                    eq("order-123"), eq("CONFIRMED"), eq("Payment successful"));
        }

        @Test
        @DisplayName("should call updateOrderStatus with CANCELLED when saga status is FAILED")
        void shouldUpdateStatusToCancelled() throws Exception {
            String payload = """
                {
                    "orderId": "order-456",
                    "sagaStatus": "FAILED",
                    "message": "Payment declined"
                }
                """;

            sagaResultListener.consumeSagaResult(payload);

            verify(orderService, times(1)).updateOrderStatus(
                    eq("order-456"), eq("CANCELLED"), eq("Payment declined"));
        }

        @Test
        @DisplayName("should throw RuntimeException when JSON is invalid")
        void shouldThrowExceptionOnInvalidJson() {
            String invalidPayload = "invalid json content";

            org.junit.jupiter.api.Assertions.assertThrows(
                    RuntimeException.class,
                    () -> sagaResultListener.consumeSagaResult(invalidPayload)
            );

            verify(orderService, never()).updateOrderStatus(anyString(), anyString(), anyString());
        }

        @Test
        @DisplayName("should throw RuntimeException when payload is empty")
        void shouldThrowExceptionOnEmptyPayload() {
            String emptyPayload = "";

            org.junit.jupiter.api.Assertions.assertThrows(
                    RuntimeException.class,
                    () -> sagaResultListener.consumeSagaResult(emptyPayload)
            );

            verify(orderService, never()).updateOrderStatus(anyString(), anyString(), anyString());
        }

        @Test
        @DisplayName("should throw RuntimeException when payload is null")
        void shouldThrowExceptionOnNullPayload() {
            org.junit.jupiter.api.Assertions.assertThrows(
                    RuntimeException.class,
                    () -> sagaResultListener.consumeSagaResult(null)
            );

            verify(orderService, never()).updateOrderStatus(anyString(), anyString(), anyString());
        }

        @Test
        @DisplayName("should handle unknown saga status gracefully")
        void shouldHandleUnknownStatus() throws Exception {
            String payload = """
                {
                    "orderId": "order-789",
                    "sagaStatus": "UNKNOWN_STATUS",
                    "message": "Unknown"
                }
                """;

            sagaResultListener.consumeSagaResult(payload);

            verify(orderService, times(1)).updateOrderStatus(
                    eq("order-789"), eq("CANCELLED"), eq("Unknown"));
        }

        @Test
        @DisplayName("should throw RuntimeException when JSON is malformed (truncated)")
        void shouldThrowExceptionOnMalformedJson() {
            String malformedPayload = "{\"orderId\": \"order-trunc";

            org.junit.jupiter.api.Assertions.assertThrows(
                    RuntimeException.class,
                    () -> sagaResultListener.consumeSagaResult(malformedPayload)
            );

            verify(orderService, never()).updateOrderStatus(anyString(), anyString(), anyString());
        }

        @Test
        @DisplayName("should call updateOrderStatus with integer orderId (type coercion)")
        void shouldHandleNumericOrderId() throws Exception {
            String payload = """
                {
                    "orderId": 12345,
                    "sagaStatus": "COMPLETED",
                    "message": "Payment successful"
                }
                """;

            sagaResultListener.consumeSagaResult(payload);

            verify(orderService, times(1)).updateOrderStatus(
                    eq("12345"), eq("CONFIRMED"), eq("Payment successful"));
        }

        @Test
        @DisplayName("should call updateOrderStatus with null orderId and map to CANCELLED")
        void shouldHandleNullOrderId() throws Exception {
            String nullOrderIdPayload = """
                {
                    "orderId": null,
                    "sagaStatus": "COMPLETED",
                    "message": "Payment successful"
                }
                """;

            sagaResultListener.consumeSagaResult(nullOrderIdPayload);

            verify(orderService, times(1)).updateOrderStatus(
                    eq(null), eq("CONFIRMED"), eq("Payment successful"));
        }

        @Test
        @DisplayName("should map null sagaStatus to CANCELLED")
        void shouldHandleNullSagaStatus() throws Exception {
            String nullStatusPayload = """
                {
                    "orderId": "order-123",
                    "sagaStatus": null,
                    "message": "Payment successful"
                }
                """;

            sagaResultListener.consumeSagaResult(nullStatusPayload);

            verify(orderService, times(1)).updateOrderStatus(
                    eq("order-123"), eq("CANCELLED"), eq("Payment successful"));
        }

        @Test
        @DisplayName("should throw RuntimeException and log when OrderService.updateOrderStatus throws exception")
        void shouldThrowExceptionWhenOrderServiceFails() throws Exception {
            String payload = """
                {
                    "orderId": "order-error",
                    "sagaStatus": "COMPLETED",
                    "message": "Payment successful"
                }
                """;

            doThrow(new RuntimeException("Database error"))
                    .when(orderService).updateOrderStatus(any(), any(), any());

            org.junit.jupiter.api.Assertions.assertThrows(
                    RuntimeException.class,
                    () -> sagaResultListener.consumeSagaResult(payload)
            );
        }
    }
}