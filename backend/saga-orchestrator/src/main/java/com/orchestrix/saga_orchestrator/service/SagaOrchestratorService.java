package com.orchestrix.saga_orchestrator.service;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.InventoryResponseEvent;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.ManualOverrideCommand;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.OrderCreatedEvent;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.PaymentProcessedEvent;

public interface SagaOrchestratorService {

    void handleOrderCreated(OrderCreatedEvent event);

    void handleInventoryResponse(InventoryResponseEvent event);

    void handlePaymentResponse(PaymentProcessedEvent event);

    void handleCompensationFailed(com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.CompensationFailedEvent event);

    void handleManualOverride(ManualOverrideCommand command);
}