package com.orchestrix.order_service.infrastructure.messaging;

import com.orchestrix.order_service.domain.model.OutboxEvent;
import com.orchestrix.order_service.domain.repository.OutboxEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Component
public class OutboxRelayWorker {

    private static final Logger log = LoggerFactory.getLogger(OutboxRelayWorker.class);
    private final OutboxEventRepository outboxEventRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;

    public OutboxRelayWorker(OutboxEventRepository outboxEventRepository,
                             KafkaTemplate<String, String> kafkaTemplate) {
        this.outboxEventRepository = outboxEventRepository;
        this.kafkaTemplate = kafkaTemplate;
    }

    @Scheduled(fixedDelay = 5000)
    @Transactional
    public void relayEvents() {
        List<OutboxEvent> events = outboxEventRepository.findUnprocessedEventsForUpdate();

        if (events.isEmpty()) {
            return;
        }

        log.info("[SAGA-TRACE-SYSTEM] [ORD_OUTBOX_RELAY] | action=\"fetch_events\" entity=\"OutboxEvent\" count=\"{}\" status=\"SUCCESS\" message=\"Relaying unprocessed outbox events\"", events.size());

        for (OutboxEvent event : events) {
            try {
                // Topic name that Phase 6 will listen to
                String topic = "order-events";

                // Generate or retrieve arbitrary TraceID for this batch if not present
                String traceId = java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 16);
                org.apache.kafka.clients.producer.ProducerRecord<String, String> record = 
                    new org.apache.kafka.clients.producer.ProducerRecord<>(topic, event.getAggregateId(), event.getPayload());
                record.headers().add("X-B3-TraceId", traceId.getBytes(java.nio.charset.StandardCharsets.UTF_8));

                kafkaTemplate.send(record).get();

                // Mark as processed
                event.setProcessed(true);
                log.info("[SAGA-TRACE-{}] [ORD_OUTBOX_RELAY] | action=\"relay_event\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Relayed event {}\"", traceId, event.getAggregateId(), event.getEventType());

            } catch (Exception e) {
                log.error("[SAGA-TRACE-SYSTEM] [ORD_OUTBOX_ERR] | action=\"relay_event\" entity=\"Order\" entity_id=\"{}\" status=\"FAILURE\" error_type=\"{}\" message=\"{}\"", event.getAggregateId(), e.getClass().getSimpleName(), e.getMessage());
                // Break the loop on failure to maintain strict chronological ordering.
                // It will retry on the next 5-second tick.
                break;
            }
        }

        // Spring Data JPA automatically commits the 'processed = true' updates here!
    }
}