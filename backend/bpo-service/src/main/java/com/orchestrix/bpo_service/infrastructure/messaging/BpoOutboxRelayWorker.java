package com.orchestrix.bpo_service.infrastructure.messaging;

import com.orchestrix.bpo_service.domain.model.OutboxEvent;
import com.orchestrix.bpo_service.domain.repository.OutboxEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.List;
import java.util.concurrent.TimeUnit;

@Slf4j
@Component
@EnableScheduling
@RequiredArgsConstructor
public class BpoOutboxRelayWorker {

    private final OutboxEventRepository outboxEventRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;

    @Scheduled(fixedDelay = 2000)
    public void relayEvents() {
        List<OutboxEvent> events = outboxEventRepository.findUnprocessedEventsForUpdate();

        if (events.isEmpty()) return;

        log.info("[BPO_OUTBOX_RELAY] Relaying {} unprocessed events to Kafka...", events.size());

        for (OutboxEvent event : events) {
            try {
                String topic = event.getAggregateType();

                ProducerRecord<String, String> record =
                        new ProducerRecord<>(topic, event.getAggregateId(), event.getPayload());

                String traceId = java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 16);
                record.headers().add("X-B3-TraceId", traceId.getBytes(java.nio.charset.StandardCharsets.UTF_8));

                kafkaTemplate.send(record).get(5, TimeUnit.SECONDS);

                event.setProcessed(true);
                outboxEventRepository.save(event);

                log.info("[BPO_OUTBOX_RELAY] [TRACE-{}] | entity_id=\"{}\" event_type=\"{}\" status=\"SUCCESS\"",
                        traceId, event.getAggregateId(), event.getEventType());

            } catch (Exception e) {
                log.error("[BPO_OUTBOX_RELAY] Failed to relay event {} for order {}: {}",
                        event.getId(), event.getAggregateId(), e.getMessage());
                break;
            }
        }
    }
}
