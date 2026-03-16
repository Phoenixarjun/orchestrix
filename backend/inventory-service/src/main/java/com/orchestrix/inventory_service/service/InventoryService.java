package com.orchestrix.inventory_service.service;

import com.orchestrix.inventory_service.infrastructure.messaging.dto.ReserveInventoryCommand;

public interface InventoryService {

    void reserveStock(ReserveInventoryCommand command);

    void releaseStock(ReserveInventoryCommand command);
}