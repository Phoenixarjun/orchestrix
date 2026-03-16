package com.orchestrix.payment_service.infrastructure.messaging;

import com.orchestrix.payment_service.domain.model.OutboxEvent;
import com.orchestrix.payment_service.domain.repository.OutboxEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

@Slf4j
@Component
@EnableScheduling
@RequiredArgsConstructor
public class OutboxRelayWorker {

    private final OutboxEventRepository outboxEventRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;

    @Scheduled(fixedDelay = 2000)
    @Transactional
    public void relayEvents() {
        List<OutboxEvent> events = outboxEventRepository.findUnprocessedEventsForUpdate();
        if (events.isEmpty()) return;

        log.info("Relaying {} unprocessed payment outbox events to Kafka...", events.size());

        for (OutboxEvent event : events) {
            try {
                // We use aggregateType to define the target Kafka topic
                ProducerRecord<String, String> record = new ProducerRecord<>(
                        event.getAggregateType(), 
                        event.getAggregateId(), 
                        event.getPayload()
                );

                // Inject Trace ID for Distributed Tracing
                String traceId = UUID.randomUUID().toString().replace("-", "").substring(0, 16);
                record.headers().add("X-B3-TraceId", traceId.getBytes(StandardCharsets.UTF_8));

                kafkaTemplate.send(record).get(); // Synchronous get() ensures Kafka accepted it

                event.setProcessed(true);
                log.info("[SAGA-TRACE-{}] [PAY_OUTBOX_RELAY] | action=\"relay_event\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Relayed event {}\"", traceId, event.getAggregateId(), event.getEventType());
            } catch (Exception e) {
                log.error("[SAGA-TRACE-SYSTEM] [PAY_OUTBOX_ERR] | action=\"relay_event\" entity=\"Order\" entity_id=\"{}\" status=\"FAILURE\" error_type=\"{}\" message=\"{}\"", event.getAggregateId(), e.getClass().getSimpleName(), e.getMessage());
                break; // Break the loop on failure to prevent out-of-order processing
            }
        }
    }
}