package com.orchestrix.order_service.service;

import com.orchestrix.order_service.domain.model.Order;

public interface OrderService {
    Order checkout(String userId, String idempotencyKey, String addressId);

    void updateOrderStatus(String orderId, String newStatus, String reason);
}
