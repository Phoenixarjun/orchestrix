package com.orchestrix.saga_orchestrator.service.impl;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.SagaResultEvent;
import com.orchestrix.saga_orchestrator.domain.model.OutboxEvent;
import com.orchestrix.saga_orchestrator.domain.model.SagaInstance;
import com.orchestrix.saga_orchestrator.domain.model.SagaStatus;
import com.orchestrix.saga_orchestrator.domain.port.InventoryCommandPublisher;
import com.orchestrix.saga_orchestrator.domain.port.PaymentCommandPublisher;
import com.orchestrix.saga_orchestrator.domain.repository.OutboxEventRepository;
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
import tools.jackson.databind.ObjectMapper;

@Slf4j
@Service
@RequiredArgsConstructor
public class SagaOrchestratorServiceImpl implements SagaOrchestratorService {

    private final SagaInstanceRepository sagaRepository;
    private final InventoryCommandPublisher inventoryCommandPublisher;
    private final PaymentCommandPublisher paymentCommandPublisher;
    private final OutboxEventRepository outboxEventRepository;
    private final ObjectMapper objectMapper;

    @Override
    @Retryable(
            retryFor = ObjectOptimisticLockingFailureException.class,
            maxAttempts = 5,
            backoff = @Backoff(delay = 50, multiplier = 2.0)
    )
    @Transactional
    public void handleOrderCreated(OrderCreatedEvent event) {
        if (sagaRepository.findByOrderId(event.orderId()).isPresent()) {
            log.warn("[SAGA-ORCHESTRATOR] [SAGA_IDEMPOTENCY] | action=\"initialize_saga\" entity=\"Saga\" entity_id=\"{}\" status=\"SKIPPED\" message=\"Saga already exists for order\"", event.orderId());
            return;
        }

        String serializedPayload;
        try {
            serializedPayload = objectMapper.writeValueAsString(event);
        } catch (Exception e) {
            throw new RuntimeException("Failed to serialize OrderCreatedEvent payload", e);
        }

        try {
            ReserveInventoryCommand command = new ReserveInventoryCommand(event.orderId(), event.items());
            inventoryCommandPublisher.publish(command);

            SagaInstance saga = SagaInstance.builder()
                    .orderId(event.orderId())
                    .customerId(event.customerId())
                    .totalAmount(event.totalAmount())
                    .status(SagaStatus.PENDING_INVENTORY)
                    .originalPayload(serializedPayload)
                    .build();

            sagaRepository.save(saga);

            log.info("[SAGA-ORCHESTRATOR] [SAGA_STATE] | action=\"initialize_saga\" entity=\"Saga\" entity_id=\"{}\" status=\"PENDING\" message=\"Inventory reservation command published to Outbox\"", event.orderId());
        } catch (Exception e) {
            log.error("[SAGA-ORCHESTRATOR] [SAGA_ERR] | action=\"initialize_saga\" entity=\"Saga\" entity_id=\"{}\" status=\"FAILURE\" error_type=\"{}\" message=\"{}\"", event.orderId(), e.getClass().getSimpleName(), e.getMessage());
            throw new RuntimeException("Failed to persist initial Saga state and Outbox event", e);
        }
    }

    @Override
    @Transactional
    public void handleInventoryResponse(InventoryResponseEvent event) {
        SagaInstance saga = sagaRepository.findByOrderId(event.orderId())
                .orElseThrow(() -> new RuntimeException("Saga not found for Order: " + event.orderId()));

        // Idempotency: Prevent processing inventory response multiple times
        if (saga.getStatus() != SagaStatus.PENDING_INVENTORY) {
            log.warn("[SAGA-ORCHESTRATOR] [SAGA_IDEMPOTENCY] | action=\"process_inventory_response\" entity=\"Saga\" entity_id=\"{}\" status=\"SKIPPED\" message=\"Saga is in state {}, ignoring duplicate inventory response\"", saga.getOrderId(), saga.getStatus());
            return;
        }

        if (event.success()) {
            handleInventorySuccess(saga);
        } else {
            handleInventoryFailure(saga, event.message());
        }
    }

    private void handleInventorySuccess(SagaInstance saga) {
        log.info("[SAGA-ORCHESTRATOR] [SAGA_STATE] | action=\"transition_state\" entity=\"Saga\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Inventory reserved, transitioning to payment\"", saga.getOrderId());

        try {
            ProcessPaymentCommand command = new ProcessPaymentCommand(
                    saga.getOrderId(),
                    saga.getCustomerId(),
                    saga.getTotalAmount()
            );

            paymentCommandPublisher.publish(command);

            saga.setStatus(SagaStatus.PENDING_PAYMENT);
            sagaRepository.save(saga);

            log.info("[SAGA-ORCHESTRATOR] [SAGA_STATE] | action=\"dispatch_payment_command\" entity=\"Saga\" entity_id=\"{}\" status=\"PENDING\" message=\"ProcessPaymentCommand sent via Outbox\"", saga.getOrderId());
        } catch (Exception e) {
            log.error("[SAGA-ORCHESTRATOR] [SAGA_ERR] | action=\"dispatch_payment_command\" entity=\"Saga\" entity_id=\"{}\" status=\"FAILURE\" error_type=\"{}\" message=\"{}\"", saga.getOrderId(), e.getClass().getSimpleName(), e.getMessage());
            throw new RuntimeException("Failed to dispatch payment command", e);
        }
    }

    @Override
    @Transactional
    public void handlePaymentResponse(PaymentProcessedEvent event) {
        SagaInstance saga = sagaRepository.findByOrderId(event.orderId())
                .orElseThrow(() -> new RuntimeException("Saga not found for Order: " + event.orderId()));

        if (saga.getStatus() != SagaStatus.PENDING_PAYMENT) {
            log.warn("[SAGA-ORCHESTRATOR] [SAGA_IDEMPOTENCY] | action=\"process_payment_response\" entity=\"Saga\" entity_id=\"{}\" status=\"SKIPPED\" message=\"Saga is in state {}, ignoring duplicate payment response\"", saga.getOrderId(), saga.getStatus());
            return;
        }

        String sagaFinalStatus;

        if (event.success()) {
            log.info("[SAGA-ORCHESTRATOR] [SAGA_STATE] | action=\"complete_saga\" entity=\"Saga\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Payment approved.\"", saga.getOrderId());
            saga.setStatus(SagaStatus.COMPLETED);
            sagaFinalStatus = "COMPLETED";
        } else {
            log.warn("[SAGA-ORCHESTRATOR] [SAGA_STATE] | action=\"fail_saga\" entity=\"Saga\" entity_id=\"{}\" status=\"FAILURE\" message=\"Payment declined: {}\"", saga.getOrderId(), event.message());
            saga.setStatus(SagaStatus.PAYMENT_FAILED);
            saga.setFailureReason(event.message());
            sagaFinalStatus = "FAILED";

            try {
                OrderCreatedEvent originalEvent = objectMapper.readValue(saga.getOriginalPayload(), OrderCreatedEvent.class);
                ReserveInventoryCommand rollbackCommand = new ReserveInventoryCommand(saga.getOrderId(), originalEvent.items());

                OutboxEvent rollbackEvent = OutboxEvent.builder()
                        .aggregateId(saga.getOrderId())
                        .aggregateType("inventory-rollbacks")
                        .eventType("RELEASE_INVENTORY")
                        .payload(objectMapper.writeValueAsString(rollbackCommand))
                        .build();
                outboxEventRepository.save(rollbackEvent);

                saga.setStatus(SagaStatus.COMPENSATING_INVENTORY);
                log.info("[SAGA-ORCHESTRATOR] [COMPENSATION] | action=\"dispatch_rollback\" entity=\"Saga\" entity_id=\"{}\" status=\"PENDING\" message=\"Release command sent to outbox\"", saga.getOrderId());
            } catch (Exception e) {
                log.error("[SAGA-ORCHESTRATOR] [COMPENSATION_ERR] | action=\"dispatch_rollback\" entity=\"Saga\" entity_id=\"{}\" status=\"FAILURE\" message=\"{}\"", saga.getOrderId(), e.getMessage());
                throw new RuntimeException("Failed to dispatch inventory compensation", e);
            }
        }

        sagaRepository.save(saga);

        try {
            SagaResultEvent resultEvent = new SagaResultEvent(saga.getOrderId(), sagaFinalStatus, event.message());

            OutboxEvent outboxEvent = OutboxEvent.builder()
                    .aggregateId(saga.getOrderId())
                    .aggregateType("saga-results")
                    .eventType("SAGA_COMPLETED")
                    .payload(objectMapper.writeValueAsString(resultEvent))
                    .build();
            outboxEventRepository.save(outboxEvent);

            log.info("[SAGA-ORCHESTRATOR] [SAGA_PUBLISH] | action=\"notify_order_service\" entity=\"Saga\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Saga result pushed to Outbox\"", saga.getOrderId());
        } catch (Exception e) {
            throw new RuntimeException("Failed to publish Saga Result", e);
        }
    }

    private void handleInventoryFailure(SagaInstance saga, String reason) {
        log.warn("[SAGA-ORCHESTRATOR] [SAGA_STATE] | action=\"fail_inventory\" entity=\"Saga\" entity_id=\"{}\" status=\"FAILURE\" message=\"Inventory reservation failed: {}\"", saga.getOrderId(), reason);

        try {
            SagaResultEvent resultEvent = new SagaResultEvent(saga.getOrderId(), "FAILED", "Inventory reservation failed: " + reason);

            OutboxEvent outboxEvent = OutboxEvent.builder()
                    .aggregateId(saga.getOrderId())
                    .aggregateType("saga-results")
                    .eventType("SAGA_COMPLETED")
                    .payload(objectMapper.writeValueAsString(resultEvent))
                    .build();
            outboxEventRepository.save(outboxEvent);

            saga.setStatus(SagaStatus.INVENTORY_RESERVATION_FAILED);
            saga.setFailureReason(reason);
            sagaRepository.save(saga);

            log.info("[SAGA-ORCHESTRATOR] [COMPENSATION] | action=\"notify_order_cancel\" entity=\"Order\" entity_id=\"{}\" status=\"PENDING\" message=\"Initiating order cancellation due to inventory failure\"", saga.getOrderId());
        } catch (Exception e) {
            log.error("[SAGA-ORCHESTRATOR] [COMPENSATION_ERR] | action=\"notify_order_cancel\" entity=\"Saga\" entity_id=\"{}\" status=\"FAILURE\" message=\"{}\"", saga.getOrderId(), e.getMessage());
            throw new RuntimeException("Failed to notify order service of inventory failure", e);
        }
    }

    @Override
    @Transactional
    public void handleCompensationFailed(CompensationFailedEvent event) {
        SagaInstance saga = sagaRepository.findByOrderId(event.orderId())
                .orElseThrow(() -> new RuntimeException("Saga not found for Order: " + event.orderId()));

        saga.setStatus(SagaStatus.COMPENSATION_FAILED);
        saga.setFailureReason("Rollback failed: " + event.reason());
        sagaRepository.save(saga);

        log.error("[SAGA-ORCHESTRATOR] [CRITICAL_FAILURE] | action=\"saga_compensation_failed\" entity=\"Saga\" entity_id=\"{}\" status=\"COMPENSATION_FAILED\" message=\"Saga requires manual engineering intervention!\"", event.orderId());
    }

    @Override
    @Transactional
    public void handleManualOverride(ManualOverrideCommand command) {
        SagaInstance saga = sagaRepository.findByOrderId(command.orderId())
                .orElseThrow(() -> new SagaNotFoundException("Saga not found for Order: " + command.orderId()));

        log.warn("[SAGA-ORCHESTRATOR] [MANUAL_INTERVENTION] | action=\"{}\" entity=\"Saga\" entity_id=\"{}\" agent=\"{}\" reason=\"{}\" current_status=\"{}\"",
                command.action(), saga.getOrderId(), command.agentId(), command.reason(), saga.getStatus());

        // FIXED: State validation - prevent refunding already completed orders
        if (saga.getStatus() == SagaStatus.COMPLETED) {
            log.error("[SAGA-ORCHESTRATOR] [INVALID_STATE] Cannot process override on COMPLETED saga: {}", saga.getOrderId());
            throw new IllegalStateException("Cannot refund completed saga: " + saga.getOrderId() + " (status: COMPLETED)");
        }

        // FIXED: Log warning for already compensating sagas
        if (saga.getStatus() == SagaStatus.COMPENSATION_FAILED) {
            log.warn("[SAGA-ORCHESTRATOR] [MANUAL_OVERRIDE] Processing override on saga in COMPENSATION_FAILED state (order: {})", saga.getOrderId());
        }

        if ("FORCE_REFUND".equals(command.action())) {
            // Update Saga State
            saga.setStatus(SagaStatus.COMPENSATING_INVENTORY);
            saga.setFailureReason("Manual BPO Refund: " + command.reason());
            sagaRepository.save(saga);

            try {
                // Tell Order Service to cancel it via Outbox
                SagaResultEvent resultEvent = new SagaResultEvent(saga.getOrderId(), "FAILED", "Order manually refunded by support.");
                OutboxEvent outboxEvent = OutboxEvent.builder()
                        .aggregateId(saga.getOrderId())
                        .aggregateType("saga-results")
                        .eventType("SAGA_COMPLETED")
                        .payload(objectMapper.writeValueAsString(resultEvent))
                        .build();
                outboxEventRepository.save(outboxEvent);

                log.info("[SAGA-ORCHESTRATOR] [COMPENSATION] | action=\"manual_refund_triggered\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\"", saga.getOrderId());
            } catch (Exception e) {
                throw new RuntimeException("Failed to process manual override outbox event", e);
            }
        } else {
            // FIXED: Unknown action - throw exception instead of silent ignore
            log.error("[SAGA-ORCHESTRATOR] [UNKNOWN_ACTION] Unknown override action '{}' for order {}. Known actions: FORCE_REFUND",
                    command.action(), command.orderId());
            throw new IllegalArgumentException("Unknown override action: " + command.action() + ". Known actions: FORCE_REFUND");
        }
    }

    public static class SagaNotFoundException extends RuntimeException {
        public SagaNotFoundException(String message) {
            super(message);
        }
    }
}
