package com.orchestrix.payment_service.infrastructure.messaging.dto;

import java.math.BigDecimal;

public record ProcessPaymentCommand(
        String orderId,
        String customerId,
        BigDecimal totalAmount
) {}