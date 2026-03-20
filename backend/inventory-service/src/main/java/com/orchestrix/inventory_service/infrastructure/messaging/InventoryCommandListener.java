package com.orchestrix.inventory_service.infrastructure.messaging;

import com.orchestrix.inventory_service.domain.model.OutboxEvent;
import com.orchestrix.inventory_service.domain.repository.OutboxEventRepository;
import com.orchestrix.inventory_service.infrastructure.messaging.dto.InventoryReservedEvent;
import com.orchestrix.inventory_service.infrastructure.messaging.dto.ReserveInventoryCommand;
import com.orchestrix.inventory_service.service.InventoryService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import com.orchestrix.inventory_service.infrastructure.idempotency.Idempotent;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Slf4j
@Component
@RequiredArgsConstructor
public class InventoryCommandListener {

    private final InventoryService inventoryService;
    private final ObjectMapper objectMapper;
    private final OutboxEventRepository outboxEventRepository;

    @Idempotent(commandType = "RESERVE_INVENTORY")
    @KafkaListener(topics = "inventory-commands", groupId = "inventory-service-group")
    public void consumeCommand(String payload) {
        String orderId = "UNKNOWN";
        try {
            ReserveInventoryCommand command = objectMapper.readValue(payload, ReserveInventoryCommand.class);
            orderId = command.orderId();
            log.info("📥 Received ReserveInventoryCommand for Order: {}", orderId);
            
            inventoryService.reserveStock(command);
            
            // SUCCESS REPLY
            sendReply(new InventoryReservedEvent(orderId, true, "Stock reserved successfully"));
            
        } catch (Exception e) {
            log.error("❌ Stock reservation failed for Order {}: {}", orderId, e.getMessage());
            // FAILURE REPLY
            sendReply(new InventoryReservedEvent(orderId, false, e.getMessage()));
        }
    }

    private void sendReply(InventoryReservedEvent event) {
        try {
            String payload = objectMapper.writeValueAsString(event);
            
            OutboxEvent outboxEvent = OutboxEvent.builder()
                    .aggregateId(event.orderId())
                    .aggregateType("inventory-events") // Using aggregateType for topic routing
                    .eventType("INVENTORY_RESERVED")
                    .payload(payload)
                    .build();
                    
            outboxEventRepository.save(outboxEvent);
            log.info("📥 Saved InventoryReservedEvent to Outbox for Order: {}", event.orderId());
        } catch (Exception e) {
            log.error("❌ Failed to save reply to Outbox", e);
            throw new RuntimeException("Triggering Rollback for Outbox Event", e);
        }
    }
}