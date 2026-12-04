package com.orchestrix.bpo_service.infrastructure.messaging;

import com.orchestrix.bpo_service.domain.model.OutboxEvent;
import com.orchestrix.bpo_service.domain.repository.OutboxEventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.kafka.core.KafkaTemplate;

import java.util.List;
import java.util.concurrent.CompletableFuture;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class BpoOutboxRelayWorkerTest {

    @Mock
    private OutboxEventRepository outboxEventRepository;

    @Mock
    private KafkaTemplate<String, String> kafkaTemplate;

    @InjectMocks
    private BpoOutboxRelayWorker bpoOutboxRelayWorker;

    private OutboxEvent sampleEvent;

    @BeforeEach
    void setUp() {
        sampleEvent = OutboxEvent.builder()
                .id(1L)
                .aggregateId("ORD-12345")
                .aggregateType("manual-override-commands")
                .eventType("FORCE_REFUND")
                .payload("{\"orderId\":\"ORD-12345\",\"amount\":100}")
                .processed(false)
                .build();
    }

    // ==================== Happy Paths ====================

    @Test
    void relayEvents_withOnePendingEvent_shouldSendToKafkaAndMarkProcessed() {
        when(outboxEventRepository.findUnprocessedEventsForUpdate())
                .thenReturn(List.of(sampleEvent));
        
        when(kafkaTemplate.send(any(org.apache.kafka.clients.producer.ProducerRecord.class)))
                .thenReturn(CompletableFuture.completedFuture(null));

        bpoOutboxRelayWorker.relayEvents();

        verify(kafkaTemplate).send(any(org.apache.kafka.clients.producer.ProducerRecord.class));
        verify(outboxEventRepository).save(argThat(event -> event.getProcessed() == true));
    }

    @Test
    void relayEvents_withMultipleEvents_shouldSendAllToKafka() {
        OutboxEvent event1 = OutboxEvent.builder()
                .id(1L)
                .aggregateId("ORD-11111")
                .aggregateType("manual-override-commands")
                .eventType("FORCE_REFUND")
                .payload("{\"orderId\":\"ORD-11111\"}")
                .processed(false)
                .build();

        OutboxEvent event2 = OutboxEvent.builder()
                .id(2L)
                .aggregateId("ORD-22222")
                .aggregateType("manual-override-commands")
                .eventType("FORCE_REFUND")
                .payload("{\"orderId\":\"ORD-22222\"}")
                .processed(false)
                .build();

        when(outboxEventRepository.findUnprocessedEventsForUpdate())
                .thenReturn(List.of(event1, event2));
        
        when(kafkaTemplate.send(any(org.apache.kafka.clients.producer.ProducerRecord.class)))
                .thenReturn(CompletableFuture.completedFuture(null));

        bpoOutboxRelayWorker.relayEvents();

        verify(kafkaTemplate, times(2)).send(any(org.apache.kafka.clients.producer.ProducerRecord.class));
        verify(outboxEventRepository, times(2)).save(any(OutboxEvent.class));
    }

    @Test
    void relayEvents_withNoEvents_shouldNotSendToKafka() {
        when(outboxEventRepository.findUnprocessedEventsForUpdate())
                .thenReturn(List.of());

        bpoOutboxRelayWorker.relayEvents();

        verify(kafkaTemplate, never()).send(any(org.apache.kafka.clients.producer.ProducerRecord.class));
        verify(outboxEventRepository, never()).save(any());
    }

    // ==================== Exception Paths ====================

    @Test
    void relayEvents_whenKafkaSendFails_shouldLogErrorAndStopProcessing() {
        when(outboxEventRepository.findUnprocessedEventsForUpdate())
                .thenReturn(List.of(sampleEvent));
        
        when(kafkaTemplate.send(any(org.apache.kafka.clients.producer.ProducerRecord.class)))
                .thenThrow(new RuntimeException("Kafka broker unavailable"));

        assertDoesNotThrow(() -> bpoOutboxRelayWorker.relayEvents());

        verify(kafkaTemplate).send(any(org.apache.kafka.clients.producer.ProducerRecord.class));
        verify(outboxEventRepository, never()).save(any(OutboxEvent.class));
    }

    @Test
    void relayEvents_whenFirstEventFails_shouldSkipSameAggregateAndRelayDifferentAggregate() {
        OutboxEvent event1 = OutboxEvent.builder()
                .id(1L)
                .aggregateId("ORD-11111")
                .aggregateType("manual-override-commands")
                .eventType("FORCE_REFUND")
                .payload("{\"orderId\":\"ORD-11111\"}")
                .processed(false)
                .build();

        OutboxEvent event1FollowUp = OutboxEvent.builder()
                .id(2L)
                .aggregateId("ORD-11111")
                .aggregateType("manual-override-commands")
                .eventType("FORCE_REFUND")
                .payload("{\"orderId\":\"ORD-11111\"}")
                .processed(false)
                .build();

        OutboxEvent event2 = OutboxEvent.builder()
                .id(3L)
                .aggregateId("ORD-22222")
                .aggregateType("manual-override-commands")
                .eventType("FORCE_REFUND")
                .payload("{\"orderId\":\"ORD-22222\"}")
                .processed(false)
                .build();

        when(outboxEventRepository.findUnprocessedEventsForUpdate())
                .thenReturn(List.of(event1, event1FollowUp, event2));

        when(kafkaTemplate.send(any(org.apache.kafka.clients.producer.ProducerRecord.class)))
                .thenThrow(new RuntimeException("Kafka error"))
                .thenReturn(CompletableFuture.completedFuture(null));

        assertDoesNotThrow(() -> bpoOutboxRelayWorker.relayEvents());

        verify(kafkaTemplate, times(2)).send(any(org.apache.kafka.clients.producer.ProducerRecord.class));
        verify(outboxEventRepository, times(1)).save(argThat(e -> e.getAggregateId().equals("ORD-22222") && e.getProcessed()));
    }

    @Test
    void relayEvents_shouldProcessAllEventsIfNoFailure() {
        OutboxEvent event1 = OutboxEvent.builder()
                .id(1L)
                .aggregateId("ORD-11111")
                .aggregateType("manual-override-commands")
                .eventType("FORCE_REFUND")
                .payload("{\"orderId\":\"ORD-11111\"}")
                .processed(false)
                .build();

        OutboxEvent event2 = OutboxEvent.builder()
                .id(2L)
                .aggregateId("ORD-22222")
                .aggregateType("manual-override-commands")
                .eventType("FORCE_REFUND")
                .payload("{\"orderId\":\"ORD-22222\"}")
                .processed(false)
                .build();

        when(outboxEventRepository.findUnprocessedEventsForUpdate())
                .thenReturn(List.of(event1, event2));
        
        when(kafkaTemplate.send(any(org.apache.kafka.clients.producer.ProducerRecord.class)))
                .thenReturn(CompletableFuture.completedFuture(null));

        bpoOutboxRelayWorker.relayEvents();

        verify(kafkaTemplate, times(2)).send(any(org.apache.kafka.clients.producer.ProducerRecord.class));
        verify(outboxEventRepository, times(2)).save(argThat(e -> e.getProcessed() == true));
    }
}
