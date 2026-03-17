package com.orchestrix.saga_orchestrator.service;

import com.orchestrix.saga_orchestrator.domain.model.OutboxEvent;
import com.orchestrix.saga_orchestrator.domain.model.SagaInstance;
import com.orchestrix.saga_orchestrator.domain.model.SagaStatus;
import com.orchestrix.saga_orchestrator.domain.repository.OutboxEventRepository;
import com.orchestrix.saga_orchestrator.domain.repository.SagaInstanceRepository;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.OrderCreatedEvent;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.ReserveInventoryCommand;
import com.orchestrix.order_service.infrastructure.messaging.dto.SagaResultEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Slf4j
@Service
@EnableScheduling
@RequiredArgsConstructor
public class SagaTimeoutSweeper {

    private final SagaInstanceRepository sagaRepository;
    private final OutboxEventRepository outboxEventRepository;
    private final ObjectMapper objectMapper;

    @Scheduled(fixedRate = 60000) // Run every minute
    @Transactional
    public void sweepOrphanedSagas() {
        log.info("[SAGA-ORCHESTRATOR] [TIMEOUT_SWEEPER] | action=\"sweep_sagas\" status=\"RUNNING\" message=\"Checking for orphaned sagas\"");

        Instant timeoutThreshold = Instant.now().minus(5, ChronoUnit.MINUTES);
        
        List<SagaInstance> stuckSagas = sagaRepository.findAll().stream()
                .filter(saga -> saga.getUpdatedAt().isBefore(timeoutThreshold))
                .filter(saga -> saga.getStatus() == SagaStatus.PENDING_INVENTORY || saga.getStatus() == SagaStatus.PENDING_PAYMENT)
                .toList();
                
        if (stuckSagas.isEmpty()) return;
        
        for (SagaInstance saga : stuckSagas) {
            log.warn("[SAGA-ORCHESTRATOR] [TIMEOUT] | action=\"timeout_saga\" entity=\"Saga\" entity_id=\"{}\" status=\"TIMEOUT\" message=\"Saga stuck in {} for over 5 minutes\"", saga.getOrderId(), saga.getStatus());
            
            SagaStatus previousStatus = saga.getStatus();
            saga.setStatus(SagaStatus.TIMEOUT);
            saga.setFailureReason("Saga timed out in state: " + previousStatus.name());
            
            try {
                // If it timed out during PENDING_PAYMENT, we need to release the inventory we successfully reserved earlier!
                if (previousStatus == SagaStatus.PENDING_PAYMENT) {
                    OrderCreatedEvent originalEvent = objectMapper.readValue(saga.getOriginalPayload(), OrderCreatedEvent.class);
                    ReserveInventoryCommand rollbackCommand = new ReserveInventoryCommand(saga.getOrderId(), originalEvent.items());
                    
                    OutboxEvent rollbackEvent = OutboxEvent.builder()
                            .aggregateId(saga.getOrderId())
                            .aggregateType("inventory-rollbacks")
                            .eventType("RELEASE_INVENTORY")
                            .payload(objectMapper.writeValueAsString(rollbackCommand))
                            .build();
                    outboxEventRepository.save(rollbackEvent);
                }
                
                // Regardless of state, notify the Order Service that the Saga failed.
                SagaResultEvent resultEvent = new SagaResultEvent(saga.getOrderId(), "FAILED", "Saga Timed Out");
                OutboxEvent sagaResultOutbox = OutboxEvent.builder()
                        .aggregateId(saga.getOrderId())
                        .aggregateType("saga-results")
                        .eventType("SAGA_COMPLETED")
                        .payload(objectMapper.writeValueAsString(resultEvent))
                        .build();
                outboxEventRepository.save(sagaResultOutbox);
                
                sagaRepository.save(saga);
                log.info("[SAGA-ORCHESTRATOR] [TIMEOUT_RESOLVED] | action=\"timeout_resolved\" entity=\"Saga\" entity_id=\"{}\"", saga.getOrderId());
                
            } catch (Exception e) {
                log.error("[SAGA-ORCHESTRATOR] [TIMEOUT_ERR] | action=\"timeout_saga\" entity=\"Saga\" entity_id=\"{}\" status=\"FAILURE\" message=\"Failed to emit compensating events for timeout\"", saga.getOrderId(), e);
            }
        }
    }
}
