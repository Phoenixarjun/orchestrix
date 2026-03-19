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

import java.util.HashMap;
import java.util.List;
import java.util.Map;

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
        log.info("[INVENTORY_SVC] [RESERVE_STOCK] | action=\"check_stock\" entity=\"Order\" entity_id=\"{}\" status=\"PENDING\"", command.orderId());

        for (var item : command.items()) {
            Stock stock = stockRepository.findById(item.productId())
                    .orElseThrow(() -> new RuntimeException("Product not found: " + item.productId()));

            if (stock.getQuantity() < item.quantity()) {
                throw new RuntimeException("Insufficient stock for product: " + item.productId());
            }

            stock.setQuantity(stock.getQuantity() - item.quantity());
            stockRepository.save(stock);

            log.info("[INVENTORY_SVC] [RESERVE_STOCK] | action=\"deduct_item\" entity=\"Stock\" entity_id=\"{}\" quantity_deducted=\"{}\" status=\"SUCCESS\"", item.productId(), item.quantity());
        }
    }

    @Override
    @Retryable(
            retryFor = ObjectOptimisticLockingFailureException.class,
            maxAttempts = 5,
            backoff = @Backoff(delay = 50, multiplier = 2.0)
    )
    @Transactional
    public void releaseStock(ReserveInventoryCommand command) {
        log.info("[INVENTORY_SVC] [COMPENSATION] | action=\"release_stock\" entity=\"Order\" entity_id=\"{}\" status=\"PENDING\"", command.orderId());

        for (var item : command.items()) {
            Stock stock = stockRepository.findById(item.productId())
                    .orElseThrow(() -> new RuntimeException("Product not found for rollback: " + item.productId()));

            stock.setQuantity(stock.getQuantity() + item.quantity());
            stockRepository.save(stock);

            log.info("[INVENTORY_SVC] [COMPENSATION] | action=\"restore_item\" entity=\"Stock\" entity_id=\"{}\" quantity_restored=\"{}\" status=\"SUCCESS\"", item.productId(), item.quantity());
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, Integer> getBulkStock(List<String> productIds) {
        log.info("[INVENTORY_SVC] [BULK_STOCK] | action=\"fetch_bulk\" count={}", productIds.size());

        Map<String, Integer> stockMap = new HashMap<>();

        if (productIds == null || productIds.isEmpty()) {
            return stockMap;
        }

        List<Stock> stocks = stockRepository.findAllByProductIdsIn(productIds);

        for (String productId : productIds) {
            stockMap.put(productId, 0);
        }

        for (Stock stock : stocks) {
            stockMap.put(stock.getProductId(), stock.getQuantity());
        }

        log.info("[INVENTORY_SVC] [BULK_STOCK] | action=\"fetch_complete\" found={} total={}", stocks.size(), productIds.size());

        return stockMap;
    }

    @Override
    @Transactional
    public void updateStock(String productId, Integer quantity) {
        log.info("[INVENTORY_SVC] [ADMIN_UPDATE] | action=\"upsert_stock\" product_id=\"{}\" new_quantity={}", productId, quantity);

        Stock stock = stockRepository.findById(productId)
                .orElse(Stock.builder()
                        .productId(productId)
                        .quantity(0)
                        .build());

        stock.setQuantity(Math.max(0, quantity));
        stockRepository.save(stock);

        log.info("[INVENTORY_SVC] [ADMIN_UPDATE] | action=\"upsert_complete\" product_id=\"{}\" final_quantity={}", productId, stock.getQuantity());
    }
}
