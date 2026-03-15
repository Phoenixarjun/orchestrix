package com.orchestrix.saga_orchestrator.infrastructure.messaging;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.InventoryResponseEvent;
import com.orchestrix.saga_orchestrator.service.SagaOrchestratorService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Slf4j
@Component
@RequiredArgsConstructor
public class InventoryEventListener {

    private final SagaOrchestratorService sagaService;
    private final ObjectMapper objectMapper;

    @KafkaListener(topics = "inventory-events", groupId = "saga-orchestrator-group")
    public void consumeInventoryEvent(String payload) {
        try {
            InventoryResponseEvent event = objectMapper.readValue(payload, InventoryResponseEvent.class);
            log.info("📥 Received InventoryResponse for Order: {} [Success: {}]", event.orderId(), event.success());
            
            // Tell the brain to move to the next state
            sagaService.handleInventoryResponse(event);
            
        } catch (Exception e) {
            log.error("❌ Failed to process Inventory Event payload", e);
        }
    }
}