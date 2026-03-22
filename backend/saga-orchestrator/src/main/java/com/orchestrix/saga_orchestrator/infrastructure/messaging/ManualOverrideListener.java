package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import tools.jackson.databind.ObjectMapper;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.ManualOverrideCommand;
import com.orchestrix.saga_orchestrator.service.SagaOrchestratorService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class ManualOverrideListener {

    private final SagaOrchestratorService sagaService;
    private final ObjectMapper objectMapper;

    @KafkaListener(
            topics = "manual-override-commands",
            groupId = "saga-orchestrator-group"
    )
    public void consumeManualOverride(ConsumerRecord<String, String> record) {
        String payload = record.value();

        try {
            ManualOverrideCommand command = objectMapper.readValue(payload, ManualOverrideCommand.class);
            log.warn("[SAGA-ORCHESTRATOR] [MANUAL_OVERRIDE_RECEIVED] agent=\"{}\" order=\"{}\" action=\"{}\" reason=\"{}\"",
                    command.agentId(), command.orderId(), command.action(), command.reason());

            sagaService.handleManualOverride(command);

        } catch (Exception e) {
            log.error("[SAGA-ORCHESTRATOR] [PROCESSING_FAILURE] Failed to process Manual Override payload: {}", payload, e);
            
            // Check for specific exception types
            if (e.getMessage() != null) {
                if (e.getMessage().contains("Saga not found")) {
                    throw new NonRetryableException("Saga not found for manual override: " + payload, e);
                }
                if (e.getMessage().contains("Unknown override action")) {
                    throw new NonRetryableException("Unknown override action: " + payload, e);
                }
            }
            
            // All other exceptions are retryable
            throw new RuntimeException("Failed to process manual override", e);
        }
    }

    public static class NonRetryableException extends RuntimeException {
        public NonRetryableException(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
