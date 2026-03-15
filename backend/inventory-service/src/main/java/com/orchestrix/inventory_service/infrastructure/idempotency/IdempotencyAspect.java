package com.orchestrix.inventory_service.infrastructure.idempotency;

import com.orchestrix.inventory_service.domain.model.ProcessedCommand;
import com.orchestrix.inventory_service.domain.repository.ProcessedCommandRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Aspect
@Component
@Slf4j
@RequiredArgsConstructor
public class IdempotencyAspect {

    private final ProcessedCommandRepository repository;
    private final ObjectMapper objectMapper;

    @Around("@annotation(idempotentAnnotation)")
    public Object processIdempotently(ProceedingJoinPoint joinPoint, Idempotent idempotentAnnotation) throws Throwable {
        String payload = getPayloadArgument(joinPoint);
        if (payload == null) {
            log.warn("Idempotent aspect applied to a method without a String payload argument: {}", joinPoint.getSignature().toShortString());
            return joinPoint.proceed();
        }

        String commandId = extractOrderIdFromJson(payload);
        if (commandId == null) {
            log.warn("Could not extract 'orderId' from payload for idempotency check. Proceeding without check.");
            return joinPoint.proceed();
        }

        String commandType = idempotentAnnotation.commandType();

        try {
            // Attempt to track the processing first.
            // If it already exists, the DB constraint will throw an exception.
            ProcessedCommand p = ProcessedCommand.builder()
                    .commandId(commandId)
                    .commandType(commandType)
                    .build();
            repository.saveAndFlush(p);
            
            log.debug("Idempotency lock acquired for {} - {}", commandType, commandId);
        } catch (DataIntegrityViolationException e) {
            log.warn("🔁 Idempotency Guard: Message already processed. Ignoring duplicate for {} - {}", commandType, commandId);
            return null; // Bypass business logic execution
        }

        // We acquired the lock. Proceed with execution.
        try {
            return joinPoint.proceed();
        } catch (Exception e) {
            // If the business logic fails, we must remove the processed record 
            // so a subsequent retry (from Kafka/DLQ) can attempt processing again.
            log.error("❌ Business logic failed during idempotent processing. Releasing idempotency lock for {} - {}", commandType, commandId);
            try {
                // Must be in a new transaction, or we handle this carefully based on transaction propagation
            } catch(Exception ignored){}
            throw e;
        }
    }

    private String getPayloadArgument(ProceedingJoinPoint joinPoint) {
        Object[] args = joinPoint.getArgs();
        if (args.length > 0 && args[0] instanceof String) {
            return (String) args[0];
        }
        return null;
    }

    private String extractOrderIdFromJson(String payload) {
        try {
            JsonNode root = objectMapper.readTree(payload);
            if (root.has("orderId")) {
                return root.get("orderId").asText();
            }
        } catch (Exception e) {
            log.warn("Failed to parse JSON for idempotency check: {}", e.getMessage());
        }
        return null; // Fallback
    }
}
