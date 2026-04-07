package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.CompensationFailedEvent;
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
class CompensationEventListenerTest {

    @Mock
    private SagaOrchestratorService sagaService;

    @Mock
    private ObjectMapper objectMapper;

    @InjectMocks
    private CompensationEventListener compensationEventListener;

    @Test
    void consumeCompensationEvent_Success() throws Exception {
        String payload = "{\"orderId\":\"order-123\",\"reason\":\"Inventory service down\"}";
        CompensationFailedEvent event = new CompensationFailedEvent("order-123", "Inventory service down");

        when(objectMapper.readValue(payload, CompensationFailedEvent.class)).thenReturn(event);

        compensationEventListener.consumeCompensationEvent(payload);

        verify(sagaService, times(1)).handleCompensationFailed(event);
    }

    @Test
    void consumeCompensationEvent_Exception_Throws() throws Exception {
        String payload = "invalid-payload";

        when(objectMapper.readValue(payload, CompensationFailedEvent.class))
                .thenThrow(new RuntimeException("JSON parse error"));

        org.junit.jupiter.api.Assertions.assertThrows(RuntimeException.class, () -> {
            compensationEventListener.consumeCompensationEvent(payload);
        });

        verify(sagaService, never()).handleCompensationFailed(any());
    }
}
