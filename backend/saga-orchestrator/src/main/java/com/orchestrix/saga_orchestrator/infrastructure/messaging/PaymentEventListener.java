package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.PaymentProcessedEvent;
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
public class PaymentEventListener {

    private final SagaOrchestratorService sagaService;
    private final ObjectMapper objectMapper;

    @RetryableTopic(
            attempts = "3",
            backOff = @BackOff(delay = 1000, multiplier = 2.0),
            dltStrategy = DltStrategy.FAIL_ON_ERROR
    )
    @KafkaListener(topics = "payment-events", groupId = "saga-orchestrator-group")
    public void consumePaymentEvent(String payload) {
        try {
            PaymentProcessedEvent event = objectMapper.readValue(payload, PaymentProcessedEvent.class);
            log.info("[SAGA-ORCHESTRATOR] [KAFKA_CONSUME] | action=\"receive_payment_response\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Received success={}\"", event.orderId(), event.success());

            sagaService.handlePaymentResponse(event);

        } catch (tools.jackson.core.JacksonException e) {
            log.error("[SAGA-ORCHESTRATOR] [KAFKA_ERR] | action=\"receive_payment_response\" status=\"MALFORMED_JSON\" error_type=\"{}\" message=\"{}\"", e.getClass().getSimpleName(), e.getMessage());
            // Malformed JSON should not be retried. Suppressing and acknowledging.
        } catch (Exception e) {
            log.error("[SAGA-ORCHESTRATOR] [KAFKA_ERR] | action=\"receive_payment_response\" status=\"FAILURE\" error_type=\"{}\" message=\"{}\"", e.getClass().getSimpleName(), e.getMessage());
            throw new RuntimeException("Kafka Consumer processing failed", e);
        }
    }
}