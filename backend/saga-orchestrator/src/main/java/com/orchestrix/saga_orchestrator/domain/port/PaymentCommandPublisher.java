package com.orchestrix.saga_orchestrator.domain.port;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.ProcessPaymentCommand;

public interface PaymentCommandPublisher {
    void publish(ProcessPaymentCommand command);
}