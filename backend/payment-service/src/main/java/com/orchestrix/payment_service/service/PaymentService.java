package com.orchestrix.payment_service.service;

import com.orchestrix.payment_service.infrastructure.messaging.dto.PaymentProcessedEvent;
import com.orchestrix.payment_service.infrastructure.messaging.dto.ProcessPaymentCommand;

public interface PaymentService {
    PaymentProcessedEvent process(ProcessPaymentCommand command);
}