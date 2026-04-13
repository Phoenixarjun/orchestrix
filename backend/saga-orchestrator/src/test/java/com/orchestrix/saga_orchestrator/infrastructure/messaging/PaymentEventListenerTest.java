package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.PaymentProcessedEvent;
import com.orchestrix.saga_orchestrator.service.SagaOrchestratorService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentEventListenerTest {

    @Mock
    private SagaOrchestratorService sagaService;

    @Mock
    private ObjectMapper objectMapper;

    @InjectMocks
    private PaymentEventListener paymentEventListener;

    @Test
    void consumePaymentEvent_Success() throws Exception {
        String payload = "{\"orderId\":\"order-123\",\"success\":true,\"message\":\"Paid\"}";
        PaymentProcessedEvent event = new PaymentProcessedEvent("order-123", true, "Paid");

        when(objectMapper.readValue(payload, PaymentProcessedEvent.class)).thenReturn(event);

        paymentEventListener.consumePaymentEvent(payload);

        verify(sagaService, times(1)).handlePaymentResponse(event);
    }

    @Test
    void consumePaymentEvent_MalformedJson_Swallowed() throws Exception {
        String payload = "not-valid-json";

        when(objectMapper.readValue(payload, PaymentProcessedEvent.class))
                .thenThrow(new tools.jackson.core.JacksonException("Malformed JSON") {});

        paymentEventListener.consumePaymentEvent(payload);

        verify(sagaService, never()).handlePaymentResponse(any());
    }

    @Test
    void consumePaymentEvent_OtherException_Throws() throws Exception {
        String payload = "{\"orderId\":\"order-123\"}";
        RuntimeException serviceError = new RuntimeException("DB error");

        when(objectMapper.readValue(payload, PaymentProcessedEvent.class))
                .thenReturn(new PaymentProcessedEvent("order-123", true, "Paid"));
        doThrow(serviceError).when(sagaService).handlePaymentResponse(any());

        org.junit.jupiter.api.Assertions.assertThrows(RuntimeException.class, () -> {
            paymentEventListener.consumePaymentEvent(payload);
        });

        verify(sagaService, times(1)).handlePaymentResponse(any());
    }
}
