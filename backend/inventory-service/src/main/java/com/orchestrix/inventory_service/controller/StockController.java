package com.orchestrix.inventory_service.controller;

import com.orchestrix.inventory_service.controller.dto.StockResponse;
import com.orchestrix.inventory_service.domain.repository.StockRepository;
import com.orchestrix.inventory_service.service.InventoryService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Slf4j
@RestController
@RequestMapping("/api/inventory")
@RequiredArgsConstructor
public class StockController {

    private final StockRepository stockRepository;
    private final InventoryService inventoryService;

    @GetMapping("/{productId}")
    public ResponseEntity<?> getStock(@PathVariable String productId) {
        try {
            return stockRepository.findById(productId)
                    .map(stock -> ResponseEntity.ok(StockResponse.builder()
                            .productId(stock.getProductId())
                            .quantity(stock.getQuantity())
                            .build()))
                    .orElse(ResponseEntity.ok(StockResponse.builder()
                            .productId(productId)
                            .quantity(0)
                            .build()));
        } catch (Exception e) {
            log.error("[STOCK_CTRL] Error fetching stock for {}: {}", productId, e.getMessage());
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "Failed to fetch stock", "productId", productId));
        }
    }

    @GetMapping("/bulk")
    public ResponseEntity<?> getBulkStock(@RequestParam("productIds") String productIdsParam) {
        try {
            if (productIdsParam == null || productIdsParam.isBlank()) {
                return ResponseEntity.ok(Map.of());
            }

            List<String> productIds = Arrays.stream(productIdsParam.split(","))
                    .map(String::trim)
                    .filter(id -> !id.isEmpty())
                    .collect(Collectors.toList());

            if (productIds.isEmpty()) {
                return ResponseEntity.ok(Map.of());
            }

            if (productIds.size() > 100) {
                return ResponseEntity.badRequest()
                        .body(Map.of("error", "Maximum 100 product IDs allowed"));
            }

            log.info("[STOCK_CTRL] Bulk stock request for {} products", productIds.size());
            Map<String, Integer> bulkStock = inventoryService.getBulkStock(productIds);
            
            return ResponseEntity.ok(bulkStock);
        } catch (Exception e) {
            log.error("[STOCK_CTRL] Bulk stock error: {}", e.getMessage(), e);
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "Failed to fetch bulk stock", "message", e.getMessage()));
        }
    }

    @PutMapping("/admin/{productId}")
    public ResponseEntity<?> updateStock(
            @PathVariable String productId,
            @RequestParam("quantity") Integer quantity) {
        try {
            if (quantity < 0) {
                return ResponseEntity.badRequest()
                        .body(Map.of("error", "Quantity cannot be negative", "productId", productId));
            }

            log.info("[STOCK_CTRL] [ADMIN] Updating stock for productId={} to quantity={}", productId, quantity);
            inventoryService.updateStock(productId, quantity);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "productId", productId,
                    "quantity", quantity,
                    "message", "Stock updated successfully"
            ));
        } catch (Exception e) {
            log.error("[STOCK_CTRL] [ADMIN] Error updating stock for {}: {}", productId, e.getMessage(), e);
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "Failed to update stock", "productId", productId, "message", e.getMessage()));
        }
    }
}
