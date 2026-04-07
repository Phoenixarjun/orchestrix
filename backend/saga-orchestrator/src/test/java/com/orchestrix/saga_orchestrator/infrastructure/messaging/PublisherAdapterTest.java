package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.domain.model.OutboxEvent;
import com.orchestrix.saga_orchestrator.domain.repository.OutboxEventRepository;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.ProcessPaymentCommand;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.ReserveInventoryCommand;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PublisherAdapterTest {

    @Mock
    private OutboxEventRepository outboxEventRepository;

    @Mock
    private ObjectMapper objectMapper;

    @InjectMocks
    private InventoryCommandPublisherAdapter inventoryPublisher;

    @InjectMocks
    private PaymentCommandPublisherAdapter paymentPublisher;

    @Test
    void inventoryPublisher_Publish_SavesToOutbox() throws Exception {
        ReserveInventoryCommand command = new ReserveInventoryCommand("order-123", List.of());
        when(objectMapper.writeValueAsString(any())).thenReturn("{}");

        inventoryPublisher.publish(command);

        ArgumentCaptor<OutboxEvent> captor = ArgumentCaptor.forClass(OutboxEvent.class);
        verify(outboxEventRepository).save(captor.capture());
        
        OutboxEvent saved = captor.getValue();
        assertEquals("order-123", saved.getAggregateId());
        assertEquals("inventory-commands", saved.getAggregateType());
        assertEquals("RESERVE_INVENTORY", saved.getEventType());
    }

    @Test
    void inventoryPublisher_SerializationFails_ThrowsRuntimeException() throws Exception {
        ReserveInventoryCommand command = new ReserveInventoryCommand("order-123", List.of());
        when(objectMapper.writeValueAsString(any())).thenThrow(new RuntimeException("Serialization failed"));

        assertThrows(RuntimeException.class, () -> inventoryPublisher.publish(command));

        verify(outboxEventRepository, never()).save(any());
    }

    @Test
    void paymentPublisher_Publish_SavesToOutbox() throws Exception {
        ProcessPaymentCommand command = new ProcessPaymentCommand("order-123", "cust-456", BigDecimal.valueOf(100.0));
        when(objectMapper.writeValueAsString(any())).thenReturn("{}");

        paymentPublisher.publish(command);

        ArgumentCaptor<OutboxEvent> captor = ArgumentCaptor.forClass(OutboxEvent.class);
        verify(outboxEventRepository).save(captor.capture());
        
        OutboxEvent saved = captor.getValue();
        assertEquals("order-123", saved.getAggregateId());
        assertEquals("payment-commands", saved.getAggregateType());
        assertEquals("PROCESS_PAYMENT", saved.getEventType());
    }

    @Test
    void paymentPublisher_SerializationFails_ThrowsRuntimeException() throws Exception {
        ProcessPaymentCommand command = new ProcessPaymentCommand("order-123", "cust-456", BigDecimal.valueOf(100.0));
        when(objectMapper.writeValueAsString(any())).thenThrow(new RuntimeException("Serialization failed"));

        assertThrows(RuntimeException.class, () -> paymentPublisher.publish(command));

        verify(outboxEventRepository, never()).save(any());
    }
}
