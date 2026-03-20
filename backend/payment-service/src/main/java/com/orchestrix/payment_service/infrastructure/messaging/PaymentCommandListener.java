package com.orchestrix.payment_service.infrastructure.messaging;

import com.orchestrix.payment_service.domain.model.OutboxEvent;
import com.orchestrix.payment_service.domain.repository.OutboxEventRepository;
import com.orchestrix.payment_service.infrastructure.idempotency.Idempotent;
import com.orchestrix.payment_service.infrastructure.messaging.dto.PaymentProcessedEvent;
import com.orchestrix.payment_service.infrastructure.messaging.dto.ProcessPaymentCommand;
import com.orchestrix.payment_service.service.PaymentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

@Slf4j
@Component
@RequiredArgsConstructor
public class PaymentCommandListener {

    private final PaymentService paymentService;
    private final OutboxEventRepository outboxEventRepository;
    private final ObjectMapper objectMapper;

    @Idempotent(commandType = "PROCESS_PAYMENT")
    @Transactional
    @KafkaListener(topics = "payment-commands", groupId = "payment-service-group")
    public void consumeCommand(String payload) {
        String orderId = "UNKNOWN";
        try {
            ProcessPaymentCommand command = objectMapper.readValue(payload, ProcessPaymentCommand.class);
            orderId = command.orderId();

            log.info("📥 Received ProcessPaymentCommand for Order: {}", orderId);

            // 1. Process Payment
            PaymentProcessedEvent resultEvent = paymentService.process(command);

            // 2. Save Reply to Outbox
            String replyPayload = objectMapper.writeValueAsString(resultEvent);

            OutboxEvent outboxEvent = OutboxEvent.builder()
                    .aggregateId(orderId)
                    .aggregateType("payment-events") // Target Kafka Topic
                    .eventType(resultEvent.success() ? "PAYMENT_SUCCESS" : "PAYMENT_FAILED")
                    .payload(replyPayload)
                    .build();

            outboxEventRepository.save(outboxEvent);
            log.info("📦 Saved PaymentProcessedEvent to Outbox for Order: {}", orderId);

        } catch (Exception e) {
            log.error("❌ Critical system failure while processing payment command for Order: {}", orderId, e);
            throw new RuntimeException("Triggering Kafka Retry for Payment Command", e);
        }
    }
}