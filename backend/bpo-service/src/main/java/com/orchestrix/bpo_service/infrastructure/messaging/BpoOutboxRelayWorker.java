package com.orchestrix.bpo_service.infrastructure.messaging;

import com.orchestrix.bpo_service.domain.model.OutboxEvent;
import com.orchestrix.bpo_service.domain.repository.OutboxEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

@Slf4j
@Component
@EnableScheduling
@RequiredArgsConstructor
public class BpoOutboxRelayWorker {

    private static final int MAX_RETRIES = 5;
    private final OutboxEventRepository outboxEventRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;

    @Scheduled(fixedDelayString = "${outbox.poll.interval:1000}")
    @Transactional
    public void relayEvents() {
        List<OutboxEvent> events = outboxEventRepository.findUnprocessedEventsForUpdate();

        if (events.isEmpty()) return;

        log.info("[BPO_OUTBOX_RELAY] Relaying {} unprocessed events to Kafka...", events.size());

        Set<String> blockedAggregates = new HashSet<>();

        for (OutboxEvent event : events) {
            if (blockedAggregates.contains(event.getAggregateId())) {
                continue;
            }

            try {
                String topic = event.getAggregateType();

                ProducerRecord<String, String> record =
                        new ProducerRecord<>(topic, event.getAggregateId(), event.getPayload());

                String traceId = UUID.randomUUID().toString().replace("-", "").substring(0, 16);
                record.headers().add("X-B3-TraceId", traceId.getBytes(StandardCharsets.UTF_8));

                kafkaTemplate.send(record).get(5, TimeUnit.SECONDS);

                event.setProcessed(true);
                outboxEventRepository.save(event);

                log.info("[BPO_OUTBOX_RELAY] [TRACE-{}] | entity_id=\"{}\" event_type=\"{}\" status=\"SUCCESS\"",
                        traceId, event.getAggregateId(), event.getEventType());
            } catch (Exception e) {
                blockedAggregates.add(event.getAggregateId());
                int retries = (event.getRetryCount() == null ? 0 : event.getRetryCount()) + 1;
                event.setRetryCount(retries);
                if (retries >= MAX_RETRIES) {
                    event.setFailed(true);
                    outboxEventRepository.save(event);
                    log.error("[BPO_OUTBOX_POISON] Quarantined event {} for order {} after {} retries: {}",
                            event.getId(), event.getAggregateId(), retries, e.getMessage());
                } else {
                    log.error("[BPO_OUTBOX_RELAY] Failed to relay event {} for order {}: {}",
                            event.getId(), event.getAggregateId(), e.getMessage());
                }
            }
        }
    }

    @Scheduled(cron = "0 0 2 * * ?")
    @Transactional
    public void purgeOldProcessedEvents() {
        Instant cutoff = Instant.now().minus(7, ChronoUnit.DAYS);
        int deletedCount = outboxEventRepository.deleteProcessedBefore(cutoff);
        log.info("[BPO_OUTBOX_PRUNE] Purged {} processed outbox events older than 7 days", deletedCount);
    }
}
