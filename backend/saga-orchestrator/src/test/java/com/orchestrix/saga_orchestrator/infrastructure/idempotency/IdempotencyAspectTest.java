package com.orchestrix.saga_orchestrator.infrastructure.idempotency;

import com.orchestrix.saga_orchestrator.domain.model.ProcessedCommand;
import com.orchestrix.saga_orchestrator.domain.repository.ProcessedCommandRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.lang.reflect.Method;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class IdempotencyAspectTest {

    @Mock
    private ProcessedCommandRepository repository;

    @Mock
    private ObjectMapper objectMapper;

    private IdempotencyAspect idempotencyAspect;

    @BeforeEach
    void setUp() {
        idempotencyAspect = new IdempotencyAspect(repository, objectMapper);
    }

    @Test
    void extractOrderIdFromJson_WhenOrderIdExists_ReturnsOrderId() throws Exception {
        JsonNode orderIdNode = mock(JsonNode.class);
        JsonNode jsonNode = mock(JsonNode.class);

        when(objectMapper.readTree("{\"orderId\":\"order-123\"}")).thenReturn(jsonNode);
        when(jsonNode.has("orderId")).thenReturn(true);
        when(jsonNode.get("orderId")).thenReturn(orderIdNode);
        when(orderIdNode.asText()).thenReturn("order-123");

        String result = invokeExtractOrderId("{\"orderId\":\"order-123\"}");

        assertEquals("order-123", result);
    }

    @Test
    void extractOrderIdFromJson_WhenIdExists_ReturnsId() throws Exception {
        JsonNode idNode = mock(JsonNode.class);
        JsonNode jsonNode = mock(JsonNode.class);

        when(objectMapper.readTree("{\"id\":\"order-456\"}")).thenReturn(jsonNode);
        when(jsonNode.has("orderId")).thenReturn(false);
        when(jsonNode.has("id")).thenReturn(true);
        when(jsonNode.get("id")).thenReturn(idNode);
        when(idNode.asText()).thenReturn("order-456");

        String result = invokeExtractOrderId("{\"id\":\"order-456\"}");

        assertEquals("order-456", result);
    }

    @Test
    void extractOrderIdFromJson_WhenNoOrderId_ReturnsNull() throws Exception {
        JsonNode jsonNode = mock(JsonNode.class);

        when(objectMapper.readTree("{\"invalid\":\"payload\"}")).thenReturn(jsonNode);
        when(jsonNode.has("orderId")).thenReturn(false);
        when(jsonNode.has("id")).thenReturn(false);

        String result = invokeExtractOrderId("{\"invalid\":\"payload\"}");

        assertNull(result);
    }

    @Test
    void extractOrderIdFromJson_WhenInvalidJson_ReturnsNull() {
        when(objectMapper.readTree("invalid-json")).thenThrow(new RuntimeException("Parse error"));

        String result = invokeExtractOrderId("invalid-json");

        assertNull(result);
    }

    @Test
    void getPayloadArgument_WhenFirstArgIsString_ReturnsString() throws Exception {
        Method method = IdempotencyAspect.class.getDeclaredMethod("getPayloadArgument", org.aspectj.lang.ProceedingJoinPoint.class);
        method.setAccessible(true);

        org.aspectj.lang.ProceedingJoinPoint joinPoint = mock(org.aspectj.lang.ProceedingJoinPoint.class);
        when(joinPoint.getArgs()).thenReturn(new Object[]{"test-payload"});

        String result = (String) method.invoke(idempotencyAspect, joinPoint);

        assertEquals("test-payload", result);
    }

    @Test
    void getPayloadArgument_WhenFirstArgIsNotString_ReturnsNull() throws Exception {
        Method method = IdempotencyAspect.class.getDeclaredMethod("getPayloadArgument", org.aspectj.lang.ProceedingJoinPoint.class);
        method.setAccessible(true);

        org.aspectj.lang.ProceedingJoinPoint joinPoint = mock(org.aspectj.lang.ProceedingJoinPoint.class);
        when(joinPoint.getArgs()).thenReturn(new Object[]{123});

        String result = (String) method.invoke(idempotencyAspect, joinPoint);

        assertNull(result);
    }

    @Test
    void getPayloadArgument_WhenArgsEmpty_ReturnsNull() throws Exception {
        Method method = IdempotencyAspect.class.getDeclaredMethod("getPayloadArgument", org.aspectj.lang.ProceedingJoinPoint.class);
        method.setAccessible(true);

        org.aspectj.lang.ProceedingJoinPoint joinPoint = mock(org.aspectj.lang.ProceedingJoinPoint.class);
        when(joinPoint.getArgs()).thenReturn(new Object[]{});

        String result = (String) method.invoke(idempotencyAspect, joinPoint);

        assertNull(result);
    }

    private String invokeExtractOrderId(String payload) {
        try {
            Method method = IdempotencyAspect.class.getDeclaredMethod("extractOrderIdFromJson", String.class);
            method.setAccessible(true);
            return (String) method.invoke(idempotencyAspect, payload);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    @Test
    void processIdempotently_WhenDuplicateDetected_ReturnsNull() throws Throwable {
        JsonNode orderIdNode = mock(JsonNode.class);
        JsonNode jsonNode = mock(JsonNode.class);

        when(objectMapper.readTree("{\"orderId\":\"order-123\"}")).thenReturn(jsonNode);
        when(jsonNode.has("orderId")).thenReturn(true);
        when(jsonNode.get("orderId")).thenReturn(orderIdNode);
        when(orderIdNode.asText()).thenReturn("order-123");

        org.aspectj.lang.ProceedingJoinPoint joinPoint = mock(org.aspectj.lang.ProceedingJoinPoint.class);
        when(joinPoint.getArgs()).thenReturn(new Object[]{"{\"orderId\":\"order-123\"}"});

        Idempotent annotation = mock(Idempotent.class);
        when(annotation.commandType()).thenReturn("ORDER_CREATED");

        doThrow(new org.springframework.dao.DataIntegrityViolationException("Duplicate"))
                .when(repository).saveAndFlush(any(ProcessedCommand.class));

        Object result = idempotencyAspect.processIdempotently(joinPoint, annotation);

        assertNull(result);
        verify(repository, times(1)).saveAndFlush(any(ProcessedCommand.class));
    }

    @Test
    void constructor_CanBeInstantiated() {
        assertNotNull(idempotencyAspect);
    }
}
