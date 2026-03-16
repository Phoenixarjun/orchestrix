package com.orchestrix.order_service.infrastructure.messaging;

import com.orchestrix.order_service.infrastructure.messaging.dto.SagaResultEvent;
import com.orchestrix.order_service.service.OrderService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Slf4j
@Component
@RequiredArgsConstructor
public class SagaResultListener {

    private final OrderService orderService;
    private final ObjectMapper objectMapper;

    @KafkaListener(topics = "saga-results", groupId = "order-service-group")
    public void consumeSagaResult(String payload) {
        try {
            SagaResultEvent event = objectMapper.readValue(payload, SagaResultEvent.class);
            log.info("[ORDER_SVC] [KAFKA_CONSUME] | action=\"receive_saga_result\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Received saga status: {}\"", event.orderId(), event.sagaStatus());

            // Map Saga status to Order status
            String targetStatus = "COMPLETED".equals(event.sagaStatus()) ? "CONFIRMED" : "CANCELLED";

            orderService.updateOrderStatus(event.orderId(), targetStatus, event.message());

        } catch (Exception e) {
            log.error("[ORDER_SVC] [KAFKA_ERR] | action=\"receive_saga_result\" status=\"FAILURE\" error_type=\"{}\" message=\"{}\"", e.getClass().getSimpleName(), e.getMessage());
        }
    }
}