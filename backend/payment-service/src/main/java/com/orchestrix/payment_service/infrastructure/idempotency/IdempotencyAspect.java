package com.orchestrix.payment_service.infrastructure.idempotency;

import com.orchestrix.payment_service.domain.model.ProcessedCommand;
import com.orchestrix.payment_service.domain.repository.ProcessedCommandRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;

@Aspect
@Component
@Slf4j
@RequiredArgsConstructor
public class IdempotencyAspect {

    private final ProcessedCommandRepository processedCommandRepository;
    private final ObjectMapper objectMapper;

    @Around("@annotation(idempotentAnnotation)")
    @Transactional(propagation = Propagation.REQUIRED)
    public Object checkIdempotency(ProceedingJoinPoint joinPoint, Idempotent idempotentAnnotation) throws Throwable {
        String payload = (String) joinPoint.getArgs()[0];
        String commandType = idempotentAnnotation.commandType();
        String orderId = extractOrderId(payload);

        String uniqueCommandId = orderId + "_" + commandType;

        if (processedCommandRepository.existsById(uniqueCommandId)) {
            log.warn("🛡️ Idempotency Guard: Command {} already processed. Skipping.", uniqueCommandId);
            return null; // Halt execution, do not run the listener method
        }

        // Mark as processed
        processedCommandRepository.save(ProcessedCommand.builder()
                .commandId(uniqueCommandId)
                .processedAt(Instant.now())
                .build());

        // Continue to actual listener logic
        return joinPoint.proceed();
    }

    private String extractOrderId(String payload) {
        try {
            JsonNode node = objectMapper.readTree(payload);
            return node.get("orderId").asText();
        } catch (Exception e) {
            throw new RuntimeException("Failed to extract orderId for idempotency check", e);
        }
    }
}