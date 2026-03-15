package com.orchestrix.saga_orchestrator.infrastructure.idempotency;

import com.orchestrix.saga_orchestrator.domain.model.ProcessedCommand;
import com.orchestrix.saga_orchestrator.domain.repository.ProcessedCommandRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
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
        if (payload == null) return joinPoint.proceed();

        String commandId = extractOrderIdFromJson(payload);
        if (commandId == null) return joinPoint.proceed();

        String commandType = idempotentAnnotation.commandType();

        try {
            ProcessedCommand p = ProcessedCommand.builder()
                    .commandId(commandId)
                    .commandType(commandType)
                    .build();
            repository.saveAndFlush(p);
            log.debug("Idempotency lock acquired for {} - {}", commandType, commandId);
        } catch (DataIntegrityViolationException e) {
            log.warn("🔁 Idempotency Guard: Message already processed. Ignoring duplicate for {} - {}", commandType, commandId);
            return null; // Bypass downstream business logic
        }

        try {
            return joinPoint.proceed();
        } catch (Exception e) {
            log.error("❌ Business logic failed. Lock retained to prevent duplicate partial processing.");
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
            if (root.has("orderId")) return root.get("orderId").asText();
            // Handle OrderCreatedEvent where ID might be "id" depending on Jackson mapping
            if (root.has("id")) return root.get("id").asText(); 
        } catch (Exception e) {
            log.warn("Failed to parse JSON for idempotency check: {}", e.getMessage());
        }
        return null;
    }
}
