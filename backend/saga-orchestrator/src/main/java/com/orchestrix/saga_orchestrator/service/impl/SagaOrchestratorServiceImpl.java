package com.orchestrix.saga_orchestrator.service.impl;

import com.orchestrix.saga_orchestrator.domain.model.SagaInstance;
import com.orchestrix.saga_orchestrator.domain.model.SagaStatus;
import com.orchestrix.saga_orchestrator.domain.port.InventoryCommandPublisher;
import com.orchestrix.saga_orchestrator.domain.repository.SagaInstanceRepository;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.*;
import com.orchestrix.saga_orchestrator.service.SagaOrchestratorService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.retry.annotation.Backoff;
import org.springframework.retry.annotation.Retryable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class SagaOrchestratorServiceImpl implements SagaOrchestratorService {

    private final SagaInstanceRepository sagaRepository;
    private final InventoryCommandPublisher inventoryCommandPublisher;

    @Override
    @Retryable(
            retryFor = ObjectOptimisticLockingFailureException.class,
            maxAttempts = 5,
            backoff = @Backoff(delay = 50, multiplier = 2.0)
    )
    @Transactional
    public void handleOrderCreated(OrderCreatedEvent event) {
        // ... (Previous logic: Save STARTED -> Send Command -> Set PENDING_INVENTORY)
        if (sagaRepository.findByOrderId(event.orderId()).isPresent()) return;

        SagaInstance saga = SagaInstance.builder()
                .orderId(event.orderId())
                .customerId(event.customerId())
                .totalAmount(event.totalAmount())
                .status(SagaStatus.STARTED)
                .build();
        sagaRepository.save(saga);

        try {
            ReserveInventoryCommand command = new ReserveInventoryCommand(event.orderId(), event.items());
            inventoryCommandPublisher.publish(command);
            
            saga.setStatus(SagaStatus.PENDING_INVENTORY);
            sagaRepository.save(saga);
            log.info("📦 Step 1 Complete: Inventory reservation PENDING for Order {}", event.orderId());
        } catch (Exception e) {
            log.error("❌ Outbox Persist Failure: {}", e.getMessage());
            throw new RuntimeException(e);
        }
    }

    @Override
    @Transactional
    public void handleInventoryResponse(InventoryResponseEvent event) {
        SagaInstance saga = sagaRepository.findByOrderId(event.orderId())
                .orElseThrow(() -> new RuntimeException("Saga not found for Order: " + event.orderId()));

        if (event.success()) {
            handleInventorySuccess(saga);
        } else {
            handleInventoryFailure(saga, event.message());
        }
    }

    private void handleInventorySuccess(SagaInstance saga) {
        log.info("✅ Inventory reserved for Order {}. Transitioning to Payment.", saga.getOrderId());
        
        saga.setStatus(SagaStatus.INVENTORY_RESERVED);
        sagaRepository.save(saga);

        try {
            // NEXT STEP: Command Payment Service
            // We will build this DTO in the next phase!
            log.info("💳 Firing ProcessPaymentCommand for Order {}", saga.getOrderId());
            
            // saga.setStatus(SagaStatus.PENDING_PAYMENT);
            // sagaRepository.save(saga);
            
        } catch (Exception e) {
            log.error("❌ Failed to initiate payment: {}", e.getMessage());
        }
    }

    private void handleInventoryFailure(SagaInstance saga, String reason) {
        log.warn("⚠️ Inventory failed for Order {}: {}", saga.getOrderId(), reason);
        
        saga.setStatus(SagaStatus.INVENTORY_RESERVATION_FAILED);
        saga.setFailureReason(reason);
        sagaRepository.save(saga);

        // Notify Order Service to mark as CANCELLED
        log.info("📢 Notifying Order Service to CANCEL Order {}", saga.getOrderId());
    }
}