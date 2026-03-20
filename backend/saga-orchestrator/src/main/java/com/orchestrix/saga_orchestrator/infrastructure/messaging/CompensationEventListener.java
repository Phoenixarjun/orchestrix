package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.CompensationFailedEvent;
import com.orchestrix.saga_orchestrator.service.SagaOrchestratorService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.annotation.RetryableTopic;
import org.springframework.kafka.retrytopic.DltStrategy;
import org.springframework.kafka.annotation.BackOff;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Slf4j
@Component
@RequiredArgsConstructor
public class CompensationEventListener {

    private final SagaOrchestratorService sagaService;
    private final ObjectMapper objectMapper;

    @RetryableTopic(
            attempts = "3",
            backOff = @BackOff(delay = 1000, multiplier = 2.0),
            dltStrategy = DltStrategy.FAIL_ON_ERROR
    )
    @KafkaListener(topics = "compensation-events", groupId = "saga-orchestrator-group")
    public void consumeCompensationEvent(String payload) {
        try {
            CompensationFailedEvent event = objectMapper.readValue(payload, CompensationFailedEvent.class);
            log.error("📥 Received CompensationFailedEvent for Order: {}", event.orderId());
            sagaService.handleCompensationFailed(event);
        } catch (Exception e) {
            log.error("❌ Failed to process Compensation Event payload", e);
            throw new RuntimeException("Triggering Retry/DLQ for compensation event", e);
        }
    }
}
