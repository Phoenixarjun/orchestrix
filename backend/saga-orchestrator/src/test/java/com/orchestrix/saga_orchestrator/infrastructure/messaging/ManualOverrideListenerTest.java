package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.ManualOverrideCommand;
import com.orchestrix.saga_orchestrator.service.SagaOrchestratorService;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tools.jackson.databind.ObjectMapper;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ManualOverrideListenerTest {

    @Mock
    private SagaOrchestratorService sagaService;

    @Mock
    private ObjectMapper objectMapper;

    @InjectMocks
    private ManualOverrideListener manualOverrideListener;

    @Test
    void consumeManualOverride_Success() throws Exception {
        String payload = "{\"orderId\":\"order-123\",\"agentId\":\"agent-1\",\"action\":\"FORCE_REFUND\",\"reason\":\"Customer request\"}";
        ManualOverrideCommand command = new ManualOverrideCommand("order-123", "agent-1", "FORCE_REFUND", "Customer request");
        ConsumerRecord<String, String> record = new ConsumerRecord<>("manual-override-commands", 0, 0L, "key", payload);

        when(objectMapper.readValue(payload, ManualOverrideCommand.class)).thenReturn(command);

        manualOverrideListener.consumeManualOverride(record);

        verify(sagaService, times(1)).handleManualOverride(command);
    }

    @Test
    void consumeManualOverride_SagaNotFound_ThrowsNonRetryable() throws Exception {
        String payload = "{\"orderId\":\"unknown-order\"}";
        ManualOverrideCommand command = new ManualOverrideCommand("unknown-order", "agent-1", "FORCE_REFUND", "Test");
        ConsumerRecord<String, String> record = new ConsumerRecord<>("manual-override-commands", 0, 0L, "key", payload);

        when(objectMapper.readValue(payload, ManualOverrideCommand.class)).thenReturn(command);
        doThrow(new RuntimeException("Saga not found for order: unknown-order"))
                .when(sagaService).handleManualOverride(any());

        org.junit.jupiter.api.Assertions.assertThrows(ManualOverrideListener.NonRetryableException.class, () -> {
            manualOverrideListener.consumeManualOverride(record);
        });
    }

    @Test
    void consumeManualOverride_UnknownAction_ThrowsNonRetryable() throws Exception {
        String payload = "{\"orderId\":\"order-123\",\"agentId\":\"agent-1\",\"action\":\"UNKNOWN_ACTION\",\"reason\":\"Test\"}";
        ManualOverrideCommand command = new ManualOverrideCommand("order-123", "agent-1", "UNKNOWN_ACTION", "Test");
        ConsumerRecord<String, String> record = new ConsumerRecord<>("manual-override-commands", 0, 0L, "key", payload);

        when(objectMapper.readValue(payload, ManualOverrideCommand.class)).thenReturn(command);
        doThrow(new IllegalArgumentException("Unknown override action: UNKNOWN_ACTION"))
                .when(sagaService).handleManualOverride(any());

        org.junit.jupiter.api.Assertions.assertThrows(ManualOverrideListener.NonRetryableException.class, () -> {
            manualOverrideListener.consumeManualOverride(record);
        });
    }

    @Test
    void consumeManualOverride_OtherException_ThrowsRetryable() throws Exception {
        String payload = "{\"orderId\":\"order-123\"}";
        ManualOverrideCommand command = new ManualOverrideCommand("order-123", "agent-1", "FORCE_REFUND", "Test");
        ConsumerRecord<String, String> record = new ConsumerRecord<>("manual-override-commands", 0, 0L, "key", payload);

        when(objectMapper.readValue(payload, ManualOverrideCommand.class)).thenReturn(command);
        doThrow(new RuntimeException("Database connection error")).when(sagaService).handleManualOverride(any());

        org.junit.jupiter.api.Assertions.assertThrows(RuntimeException.class, () -> {
            manualOverrideListener.consumeManualOverride(record);
        });
    }
}
