package com.orchestrix.payment_service.infrastructure.messaging.dto;

public record PaymentProcessedEvent(
        String orderId,
        boolean success,
        String message
) {}