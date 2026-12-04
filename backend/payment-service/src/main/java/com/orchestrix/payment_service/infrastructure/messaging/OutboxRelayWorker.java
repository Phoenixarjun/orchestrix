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
public class OutboxRelayWorker {

    private static final int MAX_RETRIES = 5;
    private final OutboxEventRepository outboxEventRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;

    @Scheduled(fixedDelayString = "${outbox.poll.interval:1000}")
    @Transactional
    public void relayEvents() {
        List<OutboxEvent> events = outboxEventRepository.findUnprocessedEventsForUpdate();
        if (events.isEmpty()) return;

        log.info("Relaying {} unprocessed payment outbox events to Kafka...", events.size());

        Set<String> blockedAggregates = new HashSet<>();

        for (OutboxEvent event : events) {
            if (blockedAggregates.contains(event.getAggregateId())) {
                continue;
            }

            try {
                ProducerRecord<String, String> record = new ProducerRecord<>(
                        event.getAggregateType(),
                        event.getAggregateId(),
                        event.getPayload()
                );

                String traceId = UUID.randomUUID().toString().replace("-", "").substring(0, 16);
                record.headers().add("X-B3-TraceId", traceId.getBytes(StandardCharsets.UTF_8));

                kafkaTemplate.send(record).get(5, TimeUnit.SECONDS);

                event.setProcessed(true);
                log.info("[SAGA-TRACE-{}] [PAY_OUTBOX_RELAY] | action=\"relay_event\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Relayed event {}\"", traceId, event.getAggregateId(), event.getEventType());
            } catch (Exception e) {
                blockedAggregates.add(event.getAggregateId());
                int retries = (event.getRetryCount() == null ? 0 : event.getRetryCount()) + 1;
                event.setRetryCount(retries);
                if (retries >= MAX_RETRIES) {
                    event.setFailed(true);
                    log.error("[SAGA-TRACE-SYSTEM] [PAY_OUTBOX_POISON] | action=\"quarantine_event\" entity=\"Order\" entity_id=\"{}\" event_id=\"{}\" retries={} message=\"{}\"",
                            event.getAggregateId(), event.getId(), retries, e.getMessage());
                } else {
                    log.error("[SAGA-TRACE-SYSTEM] [PAY_OUTBOX_ERR] | action=\"relay_event\" entity=\"Order\" entity_id=\"{}\" status=\"FAILURE\" retries={} error_type=\"{}\" message=\"{}\"",
                            event.getAggregateId(), retries, e.getClass().getSimpleName(), e.getMessage());
                }
            }
        }
    }

    @Scheduled(cron = "0 0 2 * * ?")
    @Transactional
    public void purgeOldProcessedEvents() {
        Instant cutoff = Instant.now().minus(7, ChronoUnit.DAYS);
        int deletedCount = outboxEventRepository.deleteProcessedBefore(cutoff);
        log.info("[PAY_OUTBOX_PRUNE] Purged {} processed outbox events older than 7 days", deletedCount);
    }
}