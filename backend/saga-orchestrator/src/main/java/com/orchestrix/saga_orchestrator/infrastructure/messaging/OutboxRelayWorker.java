package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.domain.model.OutboxEvent;
import com.orchestrix.saga_orchestrator.domain.repository.OutboxEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.List;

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

        log.info("Relaying {} unprocessed saga outbox events to Kafka...", events.size());

        for (OutboxEvent event : events) {
            try {
                String topic = event.getAggregateType(); 
                
                org.apache.kafka.clients.producer.ProducerRecord<String, String> record = 
                    new org.apache.kafka.clients.producer.ProducerRecord<>(topic, event.getAggregateId(), event.getPayload());
                    
                // Generate or retrieve arbitrary TraceID for this batch if not present
                String traceId = java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 16);
                record.headers().add("X-B3-TraceId", traceId.getBytes(java.nio.charset.StandardCharsets.UTF_8));

                kafkaTemplate.send(record).get();

                event.setProcessed(true);
                log.info("[SAGA-TRACE-{}] [SAGA_OUTBOX_RELAY] | action=\"relay_event\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Relayed command {}\"", traceId, event.getAggregateId(), event.getEventType());
            } catch (Exception e) {
                log.error("[SAGA-TRACE-SYSTEM] [SAGA_OUTBOX_ERR] | action=\"relay_event\" entity=\"Order\" entity_id=\"{}\" status=\"FAILURE\" error_type=\"{}\" message=\"{}\"", event.getAggregateId(), e.getClass().getSimpleName(), e.getMessage());
                break;
            }
        }
    }
}
