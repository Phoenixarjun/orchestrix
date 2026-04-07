package com.orchestrix.payment_service.infrastructure.messaging;

import tools.jackson.databind.ObjectMapper;
import com.orchestrix.payment_service.domain.model.OutboxEvent;
import com.orchestrix.payment_service.domain.repository.OutboxEventRepository;
import com.orchestrix.payment_service.infrastructure.messaging.dto.PaymentProcessedEvent;
import com.orchestrix.payment_service.infrastructure.messaging.dto.ProcessPaymentCommand;
import com.orchestrix.payment_service.service.PaymentService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("PaymentCommandListener Tests")
class PaymentCommandListenerTest {

    @Mock
    private PaymentService paymentService;

    @Mock
    private OutboxEventRepository outboxEventRepository;

    private PaymentCommandListener listener;
    private ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        listener = new PaymentCommandListener(paymentService, outboxEventRepository, objectMapper);
    }

    @Test
    @DisplayName("should consume command, process payment, and save success event to outbox")
    void shouldConsumeCommandAndSaveSuccessEventToOutbox() throws Exception {
        String orderId = "order-123";
        String customerId = "cust-456";
        
        PaymentProcessedEvent successEvent = new PaymentProcessedEvent(orderId, true, "Approved");
        
        when(paymentService.process(any(ProcessPaymentCommand.class))).thenReturn(successEvent);
        when(outboxEventRepository.save(any(OutboxEvent.class))).thenAnswer(inv -> inv.getArgument(0));

        String payload = "{\"orderId\":\"" + orderId + "\",\"customerId\":\"" + customerId + "\",\"totalAmount\":100}";
        listener.consumeCommand(payload);

        ArgumentCaptor<ProcessPaymentCommand> commandCaptor = ArgumentCaptor.forClass(ProcessPaymentCommand.class);
        verify(paymentService).process(commandCaptor.capture());
        assertThat(commandCaptor.getValue().orderId()).isEqualTo(orderId);

        ArgumentCaptor<OutboxEvent> outboxCaptor = ArgumentCaptor.forClass(OutboxEvent.class);
        verify(outboxEventRepository).save(outboxCaptor.capture());
        OutboxEvent savedEvent = outboxCaptor.getValue();
        assertThat(savedEvent.getAggregateId()).isEqualTo(orderId);
        assertThat(savedEvent.getAggregateType()).isEqualTo("payment-events");
        assertThat(savedEvent.getEventType()).isEqualTo("PAYMENT_SUCCESS");
    }

    @Test
    @DisplayName("should save PAYMENT_FAILED event when payment declined")
    void shouldSavePaymentFailedEventWhenDeclined() throws Exception {
        String orderId = "order-declined";
        
        PaymentProcessedEvent declinedEvent = new PaymentProcessedEvent(orderId, false, "Insufficient Funds");
        
        when(paymentService.process(any(ProcessPaymentCommand.class))).thenReturn(declinedEvent);
        when(outboxEventRepository.save(any(OutboxEvent.class))).thenAnswer(inv -> inv.getArgument(0));

        String payload = "{\"orderId\":\"" + orderId + "\",\"customerId\":\"cust\",\"totalAmount\":100}";
        listener.consumeCommand(payload);

        ArgumentCaptor<OutboxEvent> outboxCaptor = ArgumentCaptor.forClass(OutboxEvent.class);
        verify(outboxEventRepository).save(outboxCaptor.capture());
        assertThat(outboxCaptor.getValue().getEventType()).isEqualTo("PAYMENT_FAILED");
    }

    @Test
    @DisplayName("should handle JSON parse exception and throw RuntimeException")
    void shouldHandleJsonParseException() {
        String invalidPayload = "not valid json";

        try {
            listener.consumeCommand(invalidPayload);
        } catch (RuntimeException e) {
            // Expected - JsonProcessingException wrapped in RuntimeException
        }

        verify(paymentService, never()).process(any());
        verify(outboxEventRepository, never()).save(any());
    }

    @Test
    @DisplayName("should handle service exception and throw RuntimeException")
    void shouldHandleServiceException() throws Exception {
        String payload = "{\"orderId\":\"order-err\",\"customerId\":\"cust\",\"totalAmount\":100}";
        
        when(paymentService.process(any(ProcessPaymentCommand.class)))
                .thenThrow(new RuntimeException("Database connection failed"));

        try {
            listener.consumeCommand(payload);
        } catch (RuntimeException e) {
            assertThat(e.getMessage()).contains("Triggering Kafka Retry");
        }

        verify(outboxEventRepository, never()).save(any());
    }
}
