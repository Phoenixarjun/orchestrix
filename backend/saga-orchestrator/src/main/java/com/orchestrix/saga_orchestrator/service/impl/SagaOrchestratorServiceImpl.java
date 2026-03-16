package com.orchestrix.saga_orchestrator.service.impl;

import com.orchestrix.order_service.infrastructure.messaging.dto.SagaResultEvent;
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

    // Make sure OutboxEventRepository and ObjectMapper are injected into this class!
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
        // Idempotency: Ignore if Saga already exists for this order
        if (sagaRepository.findByOrderId(event.orderId()).isPresent()) {
            log.warn("[SAGA-ORCHESTRATOR] [SAGA_IDEMPOTENCY] | action=\"initialize_saga\" entity=\"Saga\" entity_id=\"{}\" status=\"SKIPPED\" message=\"Saga already exists for order\"", event.orderId());
            return;
        }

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

        saga.setStatus(SagaStatus.INVENTORY_RESERVED);
        sagaRepository.save(saga);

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

        if (saga.getStatus() != SagaStatus.PENDING_PAYMENT) return;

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

            // TODO: Phase 6.5 - Send ReleaseInventoryCommand here
        }

        sagaRepository.save(saga);

        // PUBLISH THE RESULT TO THE ORDER SERVICE VIA OUTBOX
        try {
            // Note: You might need to create a quick SagaResultEvent record in the Orchestrator's DTO folder!
            SagaResultEvent resultEvent = new SagaResultEvent(saga.getOrderId(), sagaFinalStatus, event.message());

            OutboxEvent outboxEvent = OutboxEvent.builder()
                    .aggregateId(saga.getOrderId())
                    .aggregateType("saga-results") // Target Topic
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

        saga.setStatus(SagaStatus.INVENTORY_RESERVATION_FAILED);
        saga.setFailureReason(reason);
        sagaRepository.save(saga);

        // Notify Order Service to mark as CANCELLED
        log.info("[SAGA-ORCHESTRATOR] [COMPENSATION] | action=\"notify_order_cancel\" entity=\"Order\" entity_id=\"{}\" status=\"PENDING\" message=\"Initiating order cancellation due to inventory failure\"", saga.getOrderId());
    }
}