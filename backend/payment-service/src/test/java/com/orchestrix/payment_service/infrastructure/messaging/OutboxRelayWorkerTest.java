package com.orchestrix.payment_service.infrastructure.messaging;

import com.orchestrix.payment_service.domain.model.OutboxEvent;
import com.orchestrix.payment_service.domain.repository.OutboxEventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;
import org.apache.kafka.clients.producer.ProducerRecord;

import java.util.List;
import java.util.concurrent.CompletableFuture;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
@DisplayName("OutboxRelayWorker Tests")
class OutboxRelayWorkerTest {

    @Mock
    private OutboxEventRepository outboxEventRepository;

    @Mock
    private KafkaTemplate<String, String> kafkaTemplate;

    private OutboxRelayWorker relayWorker;

    @BeforeEach
    void setUp() {
        relayWorker = new OutboxRelayWorker(outboxEventRepository, kafkaTemplate);
    }

    @Test
    @DisplayName("should relay unsent events to Kafka and mark them as processed")
    void shouldRelayUnsentEventsToKafka() throws Exception {
        OutboxEvent event1 = OutboxEvent.builder()
                .id("event-1")
                .aggregateId("order-1")
                .aggregateType("payment-events")
                .eventType("PAYMENT_SUCCESS")
                .payload("{\"orderId\":\"order-1\",\"success\":true}")
                .processed(false)
                .build();

        OutboxEvent event2 = OutboxEvent.builder()
                .id("event-2")
                .aggregateId("order-2")
                .aggregateType("payment-events")
                .eventType("PAYMENT_FAILED")
                .payload("{\"orderId\":\"order-2\",\"success\":false}")
                .processed(false)
                .build();

        when(outboxEventRepository.findUnprocessedEventsForUpdate()).thenReturn(List.of(event1, event2));
        
        CompletableFuture<SendResult<String, String>> future = CompletableFuture.completedFuture(mock(SendResult.class));
        when(kafkaTemplate.send(any(ProducerRecord.class))).thenReturn(future);

        relayWorker.relayEvents();

        verify(kafkaTemplate, times(2)).send(any(ProducerRecord.class));
        assertThat(event1.isProcessed()).isTrue();
        assertThat(event2.isProcessed()).isTrue();
    }

    @Test
    @DisplayName("should do nothing when no unsent events")
    void shouldDoNothingWhenNoUnsentEvents() {
        when(outboxEventRepository.findUnprocessedEventsForUpdate()).thenReturn(List.of());

        relayWorker.relayEvents();

        verify(kafkaTemplate, never()).send(any(ProducerRecord.class));
        verify(outboxEventRepository, never()).save(any());
    }

    @Test
    @DisplayName("should isolate failing aggregate and still relay unrelated aggregate events")
    void shouldHandleKafkaSendFailure() throws Exception {
        OutboxEvent event1 = OutboxEvent.builder()
                .id("event-1")
                .aggregateId("order-1")
                .aggregateType("payment-events")
                .eventType("PAYMENT_SUCCESS")
                .payload("{\"orderId\":\"order-1\",\"success\":true}")
                .processed(false)
                .build();

        OutboxEvent event1FollowUp = OutboxEvent.builder()
                .id("event-1b")
                .aggregateId("order-1")
                .aggregateType("payment-events")
                .eventType("PAYMENT_REFUNDED")
                .payload("{\"orderId\":\"order-1\",\"success\":false}")
                .processed(false)
                .build();

        OutboxEvent event2 = OutboxEvent.builder()
                .id("event-2")
                .aggregateId("order-2")
                .aggregateType("payment-events")
                .eventType("PAYMENT_FAILED")
                .payload("{\"orderId\":\"order-2\",\"success\":false}")
                .processed(false)
                .build();

        when(outboxEventRepository.findUnprocessedEventsForUpdate()).thenReturn(List.of(event1, event1FollowUp, event2));

        CompletableFuture<SendResult<String, String>> failedFuture = new CompletableFuture<>();
        failedFuture.completeExceptionally(new RuntimeException("Kafka broker unavailable"));
        CompletableFuture<SendResult<String, String>> okFuture = CompletableFuture.completedFuture(mock(SendResult.class));

        when(kafkaTemplate.send(any(ProducerRecord.class)))
                .thenReturn(failedFuture)
                .thenReturn(okFuture);

        relayWorker.relayEvents();

        verify(kafkaTemplate, times(2)).send(any(ProducerRecord.class));
        assertThat(event1.isProcessed()).isFalse();
        assertThat(event1FollowUp.isProcessed()).isFalse();
        assertThat(event2.isProcessed()).isTrue();
    }

    @Test
    @DisplayName("should use correct topic from aggregateType")
    void shouldUseCorrectTopicFromAggregateType() throws Exception {
        OutboxEvent event = OutboxEvent.builder()
                .id("event-1")
                .aggregateId("order-1")
                .aggregateType("payment-events")
                .eventType("PAYMENT_SUCCESS")
                .payload("{\"success\":true}")
                .processed(false)
                .build();

        when(outboxEventRepository.findUnprocessedEventsForUpdate()).thenReturn(List.of(event));
        
        CompletableFuture<SendResult<String, String>> future = CompletableFuture.completedFuture(mock(SendResult.class));
        lenient().when(kafkaTemplate.send(any(ProducerRecord.class))).thenReturn(future);

        relayWorker.relayEvents();

        verify(kafkaTemplate).send(argThat((ProducerRecord<String, String> record) -> 
                record.topic().equals("payment-events")));
    }
}
