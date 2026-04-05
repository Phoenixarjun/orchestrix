package com.orchestrix.order_service.infrastructure.messaging;

import com.orchestrix.order_service.domain.model.ProductReference;
import com.orchestrix.order_service.domain.repository.ProductReferenceRepository;
import com.orchestrix.order_service.infrastructure.messaging.dto.ProductEvent;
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

import java.math.BigDecimal;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductEventConsumerTest {

    @Mock
    private ProductReferenceRepository repository;

    private ObjectMapper objectMapper = new ObjectMapper();

    private ProductEventConsumer productEventConsumer;

    @BeforeEach
    void setUp() {
        productEventConsumer = new ProductEventConsumer(repository, objectMapper);
    }

    @Nested
    @DisplayName("consumeProductEvent")
    class ConsumeProductEvent {

        @Test
        @DisplayName("should save product on PRODUCT_CREATED event")
        void shouldSaveProductOnCreated() throws Exception {
            String payload = """
                {
                    "productId": "prod-001",
                    "eventType": "PRODUCT_CREATED",
                    "name": "Test Product",
                    "price": 99.99,
                    "inStock": true
                }
                """;

            productEventConsumer.consumeProductEvent(payload);

            verify(repository, times(1)).save(argThat(product ->
                    "prod-001".equals(product.getProductId()) &&
                    "Test Product".equals(product.getName()) &&
                    product.isInStock()
            ));
        }

        @Test
        @DisplayName("should update product on PRODUCT_UPDATED event")
        void shouldUpdateProductOnUpdated() throws Exception {
            String payload = """
                {
                    "productId": "prod-002",
                    "eventType": "PRODUCT_UPDATED",
                    "name": "Updated Product",
                    "price": 149.99,
                    "inStock": false
                }
                """;

            productEventConsumer.consumeProductEvent(payload);

            verify(repository, times(1)).save(argThat(product ->
                    "prod-002".equals(product.getProductId()) &&
                    "Updated Product".equals(product.getName()) &&
                    !product.isInStock()
            ));
        }

        @Test
        @DisplayName("should delete product on PRODUCT_DELETED event")
        void shouldDeleteProductOnDeleted() throws Exception {
            String payload = """
                {
                    "productId": "prod-003",
                    "eventType": "PRODUCT_DELETED",
                    "name": "Deleted Product",
                    "price": 0.00,
                    "inStock": false
                }
                """;

            productEventConsumer.consumeProductEvent(payload);

            verify(repository, times(1)).deleteById("prod-003");
            verify(repository, never()).save(any());
        }

        @Test
        @DisplayName("should ignore unknown event type")
        void shouldIgnoreUnknownEventType() throws Exception {
            String payload = """
                {
                    "productId": "prod-004",
                    "eventType": "UNKNOWN_EVENT",
                    "name": "Unknown",
                    "price": 0.00,
                    "inStock": false
                }
                """;

            productEventConsumer.consumeProductEvent(payload);

            verify(repository, never()).save(any());
            verify(repository, never()).deleteById(anyString());
        }

        @Test
        @DisplayName("should throw exception on invalid JSON")
        void shouldThrowExceptionOnInvalidJson() {
            String invalidPayload = "not valid json";

            org.junit.jupiter.api.Assertions.assertThrows(
                    tools.jackson.core.exc.StreamReadException.class,
                    () -> productEventConsumer.consumeProductEvent(invalidPayload)
            );

            verify(repository, never()).save(any());
            verify(repository, never()).deleteById(anyString());
        }

        @Test
        @DisplayName("should throw exception on null payload")
        void shouldThrowExceptionOnNullPayload() {
            org.junit.jupiter.api.Assertions.assertThrows(
                    IllegalArgumentException.class,
                    () -> productEventConsumer.consumeProductEvent(null)
            );
        }

        @Test
        @DisplayName("should throw exception when inStock is null in payload")
        void shouldHandleMissingOptionalFields() {
            String payload = """
                {
                    "productId": "prod-005",
                    "eventType": "PRODUCT_CREATED",
                    "name": "Test",
                    "price": 10.00
                }
                """;

            org.junit.jupiter.api.Assertions.assertThrows(
                    tools.jackson.databind.exc.MismatchedInputException.class,
                    () -> productEventConsumer.consumeProductEvent(payload)
            );
        }
    }
}