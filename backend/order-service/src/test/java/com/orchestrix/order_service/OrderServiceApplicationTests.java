package com.orchestrix.order_service;

import com.orchestrix.order_service.infrastructure.messaging.ProductEventConsumer;
import com.orchestrix.order_service.infrastructure.messaging.SagaResultListener;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.springframework.kafka.core.KafkaTemplate;

@Testcontainers
@SpringBootTest
@ActiveProfiles("test")
class OrderServiceApplicationTests {

	@Container
	@ServiceConnection
	static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

	@MockitoBean
	KafkaTemplate<String, Object> kafkaTemplate;

	@MockitoBean
	ProductEventConsumer productEventConsumer;

	@MockitoBean
	SagaResultListener sagaResultListener;

	@Test
	void contextLoads() {
	}

}
