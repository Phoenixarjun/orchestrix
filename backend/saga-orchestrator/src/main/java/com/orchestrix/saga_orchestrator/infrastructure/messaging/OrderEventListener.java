package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.OrderCreatedEvent;
import com.orchestrix.saga_orchestrator.service.SagaOrchestratorService;
import lombok.AllArgsConstructor;
import lombok.RequiredArgsConstructor;
import tools.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.annotation.RetryableTopic;
import org.springframework.kafka.retrytopic.DltStrategy;
import org.springframework.kafka.annotation.BackOff;
import com.orchestrix.saga_orchestrator.infrastructure.idempotency.Idempotent;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class OrderEventListener {

    private static final Logger log = LoggerFactory.getLogger(OrderEventListener.class);
    private final SagaOrchestratorService sagaService;
    private final ObjectMapper objectMapper;


    @RetryableTopic(
            attempts = "3",
            backOff = @BackOff(delay = 1000, multiplier = 2.0),
            dltStrategy = DltStrategy.FAIL_ON_ERROR
    )
    @Idempotent(commandType = "ORDER_CREATED")
    @KafkaListener(topics = "order-events", groupId = "saga-orchestrator-group")
    public void consumeOrderEvent(String payload) {
        try {
            OrderCreatedEvent event = objectMapper.readValue(payload, OrderCreatedEvent.class);
            // FIX: Changed event.orderId() to event.id()
            log.info("📥 Received OrderCreatedEvent for Order ID: {}", event.orderId());

            // Pass to the brain
            sagaService.handleOrderCreated(event);

        } catch (Exception e) {
            log.error("❌ Failed to process Order Event payload: {}", payload, e);
            throw new RuntimeException("Triggering Retry/DLQ for payload", e);
        }
    }
}