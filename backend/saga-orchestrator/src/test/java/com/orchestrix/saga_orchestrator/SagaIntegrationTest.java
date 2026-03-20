package com.orchestrix.saga_orchestrator;

import com.orchestrix.saga_orchestrator.domain.model.ProcessedCommand;
import com.orchestrix.saga_orchestrator.domain.model.SagaInstance;
import com.orchestrix.saga_orchestrator.domain.model.SagaStatus;
import com.orchestrix.saga_orchestrator.domain.repository.ProcessedCommandRepository;
import com.orchestrix.saga_orchestrator.domain.repository.SagaInstanceRepository;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.OrderEventListener;
import com.orchestrix.saga_orchestrator.service.SagaTimeoutSweeper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Testcontainers
class SagaIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("saga_db")
            .withUsername("saga_user")
            .withPassword("saga_password");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        // Mute Kafka broker fails on context load for non-consumer logic
        registry.add("spring.kafka.bootstrap-servers", () -> "localhost:9092"); 
        registry.add("spring.kafka.listener.auto-startup", () -> "false");
    }

    @Autowired
    private SagaInstanceRepository sagaRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private SagaTimeoutSweeper sweeper;

    @Autowired
    private ProcessedCommandRepository processedCommandRepository;

    @Autowired
    private OrderEventListener orderEventListener;

    @AfterEach
    void tearDown() {
        // Purge state after runs
        sagaRepository.deleteAll();
        processedCommandRepository.deleteAll();
    }

    @Test
    void testSagaTimeoutSweeper_FindsStuckSagaAndTimesOut() {
        String orderId = "order-timedout-1";
        
        SagaInstance stuckSaga = SagaInstance.builder()
                .orderId(orderId)
                .customerId("cust-999")
                .totalAmount(BigDecimal.valueOf(150.0))
                .status(SagaStatus.PENDING_INVENTORY)
                .originalPayload("{}")
                .build();
        
        stuckSaga = sagaRepository.saveAndFlush(stuckSaga);

        // Force updatedAt to be 10 minutes ago bypassing @PreUpdate
        jdbcTemplate.update("UPDATE saga_instances SET updated_at = ? WHERE id = ?", 
                java.sql.Timestamp.from(Instant.now().minus(10, ChronoUnit.MINUTES)), 
                stuckSaga.getId());

        // Run Sweeper
        sweeper.sweepOrphanedSagas();

        // Verify Status Transition
        Optional<SagaInstance> updatedSaga = sagaRepository.findByOrderId(orderId);
        assertTrue(updatedSaga.isPresent());
        assertEquals(SagaStatus.TIMEOUT, updatedSaga.get().getStatus());
    }

    @Test
    void testIdempotencyAspect_CatchesAndBypassesDuplicate() throws Exception {
        String orderId = "order-dup-1";
        String payload = "{\"orderId\":\"" + orderId + "\",\"items\":[]}";

        // 1. Pre-insert processing lock simulating older consumption record
        ProcessedCommand lock = ProcessedCommand.builder()
                .commandId(orderId)
                .commandType("ORDER_CREATED")
                .build();
        processedCommandRepository.saveAndFlush(lock);

        // 2. Trigger EventListener (triggers IdempotencyAspect)
        // aspect will see lock exists, return null, and NEVER call sagaService.handleOrderCreated()
        assertDoesNotThrow(() -> orderEventListener.consumeOrderEvent(payload));

        // 3. Verify downstream handleOrderCreated NEVER ran (No Saga created in DB)
        Optional<SagaInstance> createdSaga = sagaRepository.findByOrderId(orderId);
        assertFalse(createdSaga.isPresent(), "Downstream logic should have been bypassed by Aspect");
    }
}
