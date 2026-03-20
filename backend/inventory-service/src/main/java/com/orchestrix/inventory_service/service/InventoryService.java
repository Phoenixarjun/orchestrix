package com.orchestrix.inventory_service.service;

import com.orchestrix.inventory_service.infrastructure.messaging.dto.ReserveInventoryCommand;

import java.util.List;
import java.util.Map;

public interface InventoryService {

    void reserveStock(ReserveInventoryCommand command);

    void releaseStock(ReserveInventoryCommand command);

    Map<String, Integer> getBulkStock(List<String> productIds);

    void updateStock(String productId, Integer quantity);
}
