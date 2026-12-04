package com.orchestrix.order_service.infrastructure.messaging;

import com.orchestrix.order_service.domain.model.OutboxEvent;
import com.orchestrix.order_service.domain.repository.OutboxEventRepository;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;

import java.util.Collections;
import java.util.List;
import java.util.concurrent.CompletableFuture;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OutboxRelayWorkerTest {

    @Mock
    private OutboxEventRepository outboxEventRepository;

    @Mock
    private KafkaTemplate<String, String> kafkaTemplate;

    @InjectMocks
    private OutboxRelayWorker outboxRelayWorker;

    @Nested
    @DisplayName("relayEvents")
    class RelayEvents {

        @Test
        @DisplayName("should return early when no unprocessed events exist")
        void shouldReturnEarlyWhenNoEvents() {
            when(outboxEventRepository.findUnprocessedEventsForUpdate()).thenReturn(Collections.emptyList());

            outboxRelayWorker.relayEvents();

            verify(outboxEventRepository).findUnprocessedEventsForUpdate();
            verifyNoInteractions(kafkaTemplate);
        }

        @Test
        @DisplayName("should attempt Kafka send when events exist")
        void shouldAttemptKafkaSendWhenEventsExist() throws Exception {
            OutboxEvent event = OutboxEvent.builder()
                    .id("event-001")
                    .aggregateId("order-123")
                    .aggregateType("ORDER")
                    .eventType("ORDER_CREATED")
                    .payload("{\"orderId\":\"order-123\"}")
                    .processed(false)
                    .build();

            @SuppressWarnings("unchecked")
            SendResult<String, String> sendResult = mock(SendResult.class);
            CompletableFuture<SendResult<String, String>> future = CompletableFuture.completedFuture(sendResult);

            when(outboxEventRepository.findUnprocessedEventsForUpdate()).thenReturn(List.of(event));
            when(kafkaTemplate.send(any(ProducerRecord.class))).thenReturn(future);

            outboxRelayWorker.relayEvents();

            verify(kafkaTemplate).send(any(ProducerRecord.class));
        }

        @Test
        @DisplayName("should isolate failing aggregate and still relay other aggregates")
        void shouldIsolateFailingAggregateAndRelayOthers() {
            OutboxEvent event1 = OutboxEvent.builder()
                    .id("event-001")
                    .aggregateId("order-123")
                    .aggregateType("ORDER")
                    .eventType("ORDER_CREATED")
                    .payload("{\"orderId\":\"order-123\"}")
                    .processed(false)
                    .build();

            OutboxEvent event1FollowUp = OutboxEvent.builder()
                    .id("event-001b")
                    .aggregateId("order-123")
                    .aggregateType("ORDER")
                    .eventType("ORDER_UPDATED")
                    .payload("{\"orderId\":\"order-123\"}")
                    .processed(false)
                    .build();

            OutboxEvent event2 = OutboxEvent.builder()
                    .id("event-002")
                    .aggregateId("order-456")
                    .aggregateType("ORDER")
                    .eventType("ORDER_CREATED")
                    .payload("{\"orderId\":\"order-456\"}")
                    .processed(false)
                    .build();

            CompletableFuture<SendResult<String, String>> failingFuture = new CompletableFuture<>();
            failingFuture.completeExceptionally(new RuntimeException("Kafka broker unavailable"));

            @SuppressWarnings("unchecked")
            SendResult<String, String> sendResult = mock(SendResult.class);
            CompletableFuture<SendResult<String, String>> okFuture = CompletableFuture.completedFuture(sendResult);

            when(outboxEventRepository.findUnprocessedEventsForUpdate()).thenReturn(List.of(event1, event1FollowUp, event2));
            when(kafkaTemplate.send(any(ProducerRecord.class)))
                    .thenReturn(failingFuture)
                    .thenReturn(okFuture);

            outboxRelayWorker.relayEvents();

            verify(kafkaTemplate, times(2)).send(any(ProducerRecord.class));
        }
    }
}
