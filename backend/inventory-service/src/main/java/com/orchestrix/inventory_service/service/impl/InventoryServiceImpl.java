package com.orchestrix.inventory_service.service.impl;

import com.orchestrix.inventory_service.domain.model.Stock;
import com.orchestrix.inventory_service.domain.repository.StockRepository;
import com.orchestrix.inventory_service.infrastructure.messaging.dto.ReserveInventoryCommand;
import com.orchestrix.inventory_service.service.InventoryService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.retry.annotation.Backoff;
import org.springframework.retry.annotation.Retryable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class InventoryServiceImpl implements InventoryService {

    private final StockRepository stockRepository;

    @Override
    @Retryable(
            retryFor = ObjectOptimisticLockingFailureException.class,
            maxAttempts = 5,
            backoff = @Backoff(delay = 50, multiplier = 2.0)
    )
    @Transactional
    public void reserveStock(ReserveInventoryCommand command) {
        log.info("📦 Checking stock for Order: {}", command.orderId());

        for (var item : command.items()) {
            Stock stock = stockRepository.findById(item.productId())
                    .orElseThrow(() -> new RuntimeException("Product not found: " + item.productId()));

            if (stock.getQuantity() < item.quantity()) {
                throw new RuntimeException("Insufficient stock for product: " + item.productId());
            }

            // Deduct stock
            stock.setQuantity(stock.getQuantity() - item.quantity());
            stockRepository.save(stock);
            log.info("✅ Reserved {} units of product {}", item.quantity(), item.productId());
        }
    }
}