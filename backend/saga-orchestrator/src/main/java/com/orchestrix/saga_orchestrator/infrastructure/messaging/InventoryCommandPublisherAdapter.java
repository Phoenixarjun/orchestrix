package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.domain.model.OutboxEvent;
import com.orchestrix.saga_orchestrator.domain.port.InventoryCommandPublisher;
import com.orchestrix.saga_orchestrator.domain.repository.OutboxEventRepository;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.ReserveInventoryCommand;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Component
@RequiredArgsConstructor
@Slf4j
public class InventoryCommandPublisherAdapter implements InventoryCommandPublisher {

    private final OutboxEventRepository outboxEventRepository;
    private final ObjectMapper objectMapper;

    @Override
    public void publish(ReserveInventoryCommand command) {
        try {
            String payload = objectMapper.writeValueAsString(command);
            OutboxEvent outboxEvent = OutboxEvent.builder()
                    .aggregateId(command.orderId())
                    .aggregateType("inventory-commands") // Target topic
                    .eventType("RESERVE_INVENTORY")
                    .payload(payload)
                    .build();
            outboxEventRepository.save(outboxEvent);
            log.debug("📦 Inventory command saved to Outbox for Order: {}", command.orderId());
        } catch (Exception e) {
            log.error("❌ Failed to serialize and publish Inventory Command to outbox", e);
            throw new RuntimeException("Outbox Persist Failure", e);
        }
    }
}
