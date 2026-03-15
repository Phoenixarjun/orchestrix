package com.orchestrix.order_service.infrastructure.messaging;

import com.orchestrix.order_service.domain.model.ProductReference;
import com.orchestrix.order_service.domain.repository.ProductReferenceRepository;
import com.orchestrix.order_service.infrastructure.messaging.dto.ProductEvent;
import tools.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.annotation.RetryableTopic;
import org.springframework.kafka.retrytopic.DltStrategy;
import org.springframework.kafka.annotation.BackOff;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(ProductEventConsumer.class);
    private final ProductReferenceRepository repository;
    private final ObjectMapper objectMapper;

    public ProductEventConsumer(ProductReferenceRepository repository, ObjectMapper objectMapper) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    @RetryableTopic(
            attempts = "3",
            backOff = @BackOff(delay = 1000, multiplier = 2.0), // Notice the capital 'O's here!
            dltStrategy = DltStrategy.FAIL_ON_ERROR,
            topicSuffixingStrategy = org.springframework.kafka.retrytopic.TopicSuffixingStrategy.SUFFIX_WITH_INDEX_VALUE
    )
    @KafkaListener(topics = "product-events", groupId = "order-service-group")
    @Transactional
    public void consumeProductEvent(String payload) throws Exception {
        ProductEvent event = objectMapper.readValue(payload, ProductEvent.class);

        switch (event.eventType()) {
            case "PRODUCT_CREATED", "PRODUCT_UPDATED" -> handleUpsert(event);
            case "PRODUCT_DELETED" -> handleDelete(event);
            default -> log.warn("Ignored unknown event type: {}", event.eventType());
        }
    }

    private void handleUpsert(ProductEvent event) {
        ProductReference reference = ProductReference.builder()
                .productId(event.productId()) // Updated to match new record field
                .name(event.name())
                .price(event.price())
                .inStock(event.inStock())
                .build();

        repository.save(reference);
        log.info("✅ Synchronized product state for ID: {}", event.productId());
    }

    private void handleDelete(ProductEvent event) {
        repository.deleteById(event.productId()); // Updated to match new record field
        log.info("🗑️ Removed product reference for ID: {}", event.productId());
    }
}