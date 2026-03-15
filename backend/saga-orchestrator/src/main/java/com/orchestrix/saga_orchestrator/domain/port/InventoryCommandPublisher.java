package com.orchestrix.saga_orchestrator.domain.port;

import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.ReserveInventoryCommand;

public interface InventoryCommandPublisher {
    void publish(ReserveInventoryCommand command);
}
