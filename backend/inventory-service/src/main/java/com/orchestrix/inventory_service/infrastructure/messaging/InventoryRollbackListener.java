package com.orchestrix.inventory_service.infrastructure.messaging;

import com.orchestrix.inventory_service.infrastructure.idempotency.Idempotent;
import com.orchestrix.inventory_service.infrastructure.messaging.dto.ReserveInventoryCommand;
import com.orchestrix.inventory_service.service.InventoryService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

@Slf4j
@Component
@RequiredArgsConstructor
public class InventoryRollbackListener {

    private final InventoryService inventoryService;
    private final ObjectMapper objectMapper;
    private final com.orchestrix.inventory_service.domain.repository.OutboxEventRepository outboxEventRepository;

    // Idempotency: Ensures we never refund the stock twice if Kafka duplicates the message!
    @Idempotent(commandType = "RELEASE_INVENTORY")
    @Transactional
    @KafkaListener(topics = "inventory-rollbacks", groupId = "inventory-service-rollback-group")
    public void consumeRollbackCommand(String payload) {
        String orderId = "UNKNOWN";
        try {
            ReserveInventoryCommand command = objectMapper.readValue(payload, ReserveInventoryCommand.class);
            orderId = command.orderId();

            log.info("[INVENTORY_SVC] [KAFKA_CONSUME] | action=\"receive_rollback_command\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\"", orderId);

            inventoryService.releaseStock(command);

        } catch (Exception e) {
            log.error("[INVENTORY_SVC] [KAFKA_ERR] | action=\"process_rollback_command\" entity=\"Order\" entity_id=\"{}\" status=\"FAILURE\" error_type=\"{}\" message=\"{}\"", orderId, e.getClass().getSimpleName(), e.getMessage());
            
            try {
                com.orchestrix.inventory_service.infrastructure.messaging.dto.CompensationFailedEvent failedEvent = 
                        new com.orchestrix.inventory_service.infrastructure.messaging.dto.CompensationFailedEvent(orderId, e.getMessage());
                com.orchestrix.inventory_service.domain.model.OutboxEvent outboxEvent = com.orchestrix.inventory_service.domain.model.OutboxEvent.builder()
                        .aggregateId(orderId)
                        .aggregateType("compensation-events")
                        .eventType("COMPENSATION_FAILED")
                        .payload(objectMapper.writeValueAsString(failedEvent))
                        .build();
                outboxEventRepository.save(outboxEvent);
            } catch (Exception outboxEx) {
                log.error("Could not save to outbox", outboxEx);
            }
            
            // Throwing triggers Spring Kafka to retry or send to Dead Letter Topic (DLT)
            throw new RuntimeException("Rollback failed, triggering retry", e);
        }
    }
}