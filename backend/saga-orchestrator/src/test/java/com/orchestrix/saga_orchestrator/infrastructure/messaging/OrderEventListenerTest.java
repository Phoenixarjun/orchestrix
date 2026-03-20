package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.OrderCreatedEvent;
import com.orchestrix.saga_orchestrator.service.SagaOrchestratorService;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Collections;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderEventListenerTest {

    @Mock
    private SagaOrchestratorService sagaService;

    @Mock
    private ObjectMapper objectMapper;

    @InjectMocks
    private OrderEventListener orderEventListener;

    @Test
    void consumeOrderEvent_Success() throws Exception {
        String payload = "{\"orderId\":\"order-123\"}";
        OrderCreatedEvent event = new OrderCreatedEvent("order-123", "cust-1", BigDecimal.valueOf(10.0), Collections.emptyList());

        when(objectMapper.readValue(payload, OrderCreatedEvent.class)).thenReturn(event);

        orderEventListener.consumeOrderEvent(payload);

        verify(sagaService, times(1)).handleOrderCreated(event);
    }

    @Test
    void consumeOrderEvent_Exception_ThrowsRuntimeException() throws Exception {
        String payload = "invalid-json";
        
        when(objectMapper.readValue(payload, OrderCreatedEvent.class)).thenThrow(new RuntimeException("JSON Error"));

        org.junit.jupiter.api.Assertions.assertThrows(RuntimeException.class, () -> {
            orderEventListener.consumeOrderEvent(payload);
        });

        verify(sagaService, never()).handleOrderCreated(any());
    }
}
