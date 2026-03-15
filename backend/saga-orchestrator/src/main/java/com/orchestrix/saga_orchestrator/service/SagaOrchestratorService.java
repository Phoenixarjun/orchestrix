package com.orchestrix.saga_orchestrator.service;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.OrderCreatedEvent;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.InventoryResponseEvent;

public interface SagaOrchestratorService {
    void handleOrderCreated(OrderCreatedEvent event);
    
    // NEW: Handle the reply from Inventory
    void handleInventoryResponse(InventoryResponseEvent event);
}