package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.domain.model.OutboxEvent;
import com.orchestrix.saga_orchestrator.domain.repository.OutboxEventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;

import org.apache.kafka.clients.producer.ProducerRecord;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CompletableFuture;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OutboxRelayWorkerTest {

    @Mock
    private OutboxEventRepository outboxEventRepository;

    @Mock
    private KafkaTemplate<String, String> kafkaTemplate;

    @InjectMocks
    private OutboxRelayWorker outboxRelayWorker;

    @Test
    void relayEvents_WhenNoEvents_DoesNothing() {
        when(outboxEventRepository.findUnprocessedEventsForUpdate()).thenReturn(Collections.emptyList());

        outboxRelayWorker.relayEvents();

        verify(kafkaTemplate, never()).send(any(String.class), any(String.class));
        verify(outboxEventRepository, never()).save(any());
    }

    @Test
    void relayEvents_WithEvents_SendsToKafkaAndMarksProcessed() throws Exception {
        OutboxEvent event1 = OutboxEvent.builder()
                .id("evt-1")
                .aggregateId("order-123")
                .aggregateType("inventory-commands")
                .eventType("RESERVE_INVENTORY")
                .payload("{\"orderId\":\"order-123\"}")
                .processed(false)
                .build();
        OutboxEvent event2 = OutboxEvent.builder()
                .id("evt-2")
                .aggregateId("order-456")
                .aggregateType("payment-commands")
                .eventType("PROCESS_PAYMENT")
                .payload("{\"orderId\":\"order-456\"}")
                .processed(false)
                .build();

        when(outboxEventRepository.findUnprocessedEventsForUpdate()).thenReturn(List.of(event1, event2));
        when(kafkaTemplate.send(any(ProducerRecord.class)))
                .thenReturn(CompletableFuture.completedFuture(null));

        outboxRelayWorker.relayEvents();

        verify(kafkaTemplate, times(2)).send(any(ProducerRecord.class));
        assertTrue(event1.isProcessed());
        assertTrue(event2.isProcessed());
    }

    @Test
    void relayEvents_WhenKafkaSendFails_SkipsSameAggregateAndRelaysOthers() throws Exception {
        OutboxEvent event1 = OutboxEvent.builder()
                .id("evt-1")
                .aggregateId("order-123")
                .aggregateType("inventory-commands")
                .eventType("RESERVE_INVENTORY")
                .payload("{\"orderId\":\"order-123\"}")
                .processed(false)
                .build();
        OutboxEvent event1FollowUp = OutboxEvent.builder()
                .id("evt-1b")
                .aggregateId("order-123")
                .aggregateType("payment-commands")
                .eventType("PROCESS_PAYMENT")
                .payload("{\"orderId\":\"order-123\"}")
                .processed(false)
                .build();
        OutboxEvent event2 = OutboxEvent.builder()
                .id("evt-2")
                .aggregateId("order-456")
                .aggregateType("payment-commands")
                .eventType("PROCESS_PAYMENT")
                .payload("{\"orderId\":\"order-456\"}")
                .processed(false)
                .build();

        when(outboxEventRepository.findUnprocessedEventsForUpdate()).thenReturn(List.of(event1, event1FollowUp, event2));
        when(kafkaTemplate.send(any(ProducerRecord.class)))
                .thenThrow(new RuntimeException("Kafka broker unavailable"))
                .thenReturn(CompletableFuture.completedFuture(null));

        outboxRelayWorker.relayEvents();

        verify(kafkaTemplate, times(2)).send(any(ProducerRecord.class));
        assertFalse(event1.isProcessed());
        assertFalse(event1FollowUp.isProcessed());
        assertTrue(event2.isProcessed());
    }
}
