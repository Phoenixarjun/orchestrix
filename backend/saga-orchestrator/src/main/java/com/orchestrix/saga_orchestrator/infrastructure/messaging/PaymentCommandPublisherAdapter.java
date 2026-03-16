package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.domain.model.OutboxEvent;
import com.orchestrix.saga_orchestrator.domain.port.PaymentCommandPublisher;
import com.orchestrix.saga_orchestrator.domain.repository.OutboxEventRepository;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.ProcessPaymentCommand;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Component
@RequiredArgsConstructor
@Slf4j
public class PaymentCommandPublisherAdapter implements PaymentCommandPublisher {

    private final OutboxEventRepository outboxEventRepository;
    private final ObjectMapper objectMapper;

    @Override
    public void publish(ProcessPaymentCommand command) {
        try {
            String payload = objectMapper.writeValueAsString(command);
            OutboxEvent outboxEvent = OutboxEvent.builder()
                    .aggregateId(command.orderId())
                    .aggregateType("payment-commands")
                    .eventType("PROCESS_PAYMENT")
                    .payload(payload)
                    .build();
            outboxEventRepository.save(outboxEvent);

            log.debug("[SAGA-ORCHESTRATOR] [OUTBOX_PERSIST] | action=\"save_payment_command\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Payment command staged in outbox\"", command.orderId());
        } catch (Exception e) {
            log.error("[SAGA-ORCHESTRATOR] [OUTBOX_ERR] | action=\"save_payment_command\" entity=\"Order\" entity_id=\"{}\" status=\"FAILURE\" error_type=\"{}\" message=\"{}\"", command.orderId(), e.getClass().getSimpleName(), e.getMessage());
            throw new RuntimeException("Outbox Persist Failure for Payment Command", e);
        }
    }
}