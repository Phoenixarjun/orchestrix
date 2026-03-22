package com.orchestrix.bpo_service.infrastructure.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * DEPRECATED: This publisher is no longer used for refund commands.
 * 
 * Refund commands are now written to the transactional outbox table (bpo_outbox_events)
 * and relayed asynchronously by BpoOutboxRelayWorker.
 * 
 * This class is kept for potential future use with non-transactional events.
 * 
 * @deprecated Use OutboxEventRepository for all events requiring guaranteed delivery
 */
@Deprecated
@Slf4j
@Component
@RequiredArgsConstructor
public class BpoKafkaPublisher {

    private static final String TOPIC = "manual-override-commands";

    /**
     * @deprecated Use OutboxEventRepository.save() instead.
     *             Direct Kafka publishing bypasses transactional safety.
     */
    @Deprecated
    public void publishOverride(String orderId, String payload) {
        log.warn("[BPO_SVC] [DEPRECATED] Direct Kafka publish called for order {}. Use OutboxEventRepository instead.", orderId);
    }
}
