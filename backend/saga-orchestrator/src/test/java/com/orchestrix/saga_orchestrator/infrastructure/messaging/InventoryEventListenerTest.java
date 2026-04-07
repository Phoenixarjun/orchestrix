package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.InventoryResponseEvent;
import com.orchestrix.saga_orchestrator.service.SagaOrchestratorService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tools.jackson.databind.ObjectMapper;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InventoryEventListenerTest {

    @Mock
    private SagaOrchestratorService sagaService;

    @Mock
    private ObjectMapper objectMapper;

    @InjectMocks
    private InventoryEventListener inventoryEventListener;

    @Test
    void consumeInventoryEvent_Success() throws Exception {
        String payload = "{\"orderId\":\"order-123\",\"success\":true,\"message\":\"Reserved\"}";
        InventoryResponseEvent event = new InventoryResponseEvent("order-123", true, "Reserved");

        when(objectMapper.readValue(payload, InventoryResponseEvent.class)).thenReturn(event);

        inventoryEventListener.consumeInventoryEvent(payload);

        verify(sagaService, times(1)).handleInventoryResponse(event);
    }

    @Test
    void consumeInventoryEvent_MalformedJson_Swallowed() throws Exception {
        String payload = "not-valid-json";

        when(objectMapper.readValue(payload, InventoryResponseEvent.class))
                .thenThrow(new tools.jackson.core.JacksonException("Malformed JSON") {});

        inventoryEventListener.consumeInventoryEvent(payload);

        verify(sagaService, never()).handleInventoryResponse(any());
    }

    @Test
    void consumeInventoryEvent_OtherException_Throws() throws Exception {
        String payload = "{\"orderId\":\"order-123\"}";
        RuntimeException serviceError = new RuntimeException("DB error");

        when(objectMapper.readValue(payload, InventoryResponseEvent.class))
                .thenReturn(new InventoryResponseEvent("order-123", true, "Reserved"));
        doThrow(serviceError).when(sagaService).handleInventoryResponse(any());

        org.junit.jupiter.api.Assertions.assertThrows(RuntimeException.class, () -> {
            inventoryEventListener.consumeInventoryEvent(payload);
        });

        verify(sagaService, times(1)).handleInventoryResponse(any());
    }
}
