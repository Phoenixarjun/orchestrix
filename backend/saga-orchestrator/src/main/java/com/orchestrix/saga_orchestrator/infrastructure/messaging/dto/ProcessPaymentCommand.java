package com.orchestrix.saga_orchestrator.infrastructure.messaging.dto;

import java.math.BigDecimal;

public record ProcessPaymentCommand(
        String orderId,
        String customerId,
        BigDecimal totalAmount
) {}