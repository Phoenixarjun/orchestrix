package com.orchestrix.inventory_service.service.impl;

import com.orchestrix.inventory_service.domain.model.Stock;
import com.orchestrix.inventory_service.domain.repository.StockRepository;
import com.orchestrix.inventory_service.infrastructure.messaging.dto.OrderItemDto;
import com.orchestrix.inventory_service.infrastructure.messaging.dto.ReserveInventoryCommand;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InventoryServiceImplTest {

    @Mock
    private StockRepository stockRepository;

    @InjectMocks
    private InventoryServiceImpl inventoryService;

    private ReserveInventoryCommand command;
    private Stock item1Stock;

    @BeforeEach
    void setUp() {
        OrderItemDto item1 = new OrderItemDto("prod-1", 2);
        command = new ReserveInventoryCommand("order-123", List.of(item1));

        item1Stock = Stock.builder()
                .productId("prod-1")
                .quantity(10)
                .build();
    }

    @Test
    void reserveStock_Success() {
        when(stockRepository.findById("prod-1")).thenReturn(Optional.of(item1Stock));
        when(stockRepository.save(any(Stock.class))).thenReturn(item1Stock);

        assertDoesNotThrow(() -> inventoryService.reserveStock(command));

        assertEquals(8, item1Stock.getQuantity());
        verify(stockRepository, times(1)).save(item1Stock);
    }

    @Test
    void reserveStock_InsufficientStock_ThrowsException() {
        item1Stock.setQuantity(1); // Only 1 in stock, request wants 2
        when(stockRepository.findById("prod-1")).thenReturn(Optional.of(item1Stock));

        RuntimeException exception = assertThrows(RuntimeException.class, 
                () -> inventoryService.reserveStock(command));

        assertTrue(exception.getMessage().contains("Insufficient stock"));
        verify(stockRepository, never()).save(any(Stock.class));
    }

    @Test
    void reserveStock_ProductNotFound_ThrowsException() {
        when(stockRepository.findById("prod-1")).thenReturn(Optional.empty());

        RuntimeException exception = assertThrows(RuntimeException.class, 
                () -> inventoryService.reserveStock(command));

        assertTrue(exception.getMessage().contains("Product not found"));
        verify(stockRepository, never()).save(any(Stock.class));
    }

    @Test
    void releaseStock_Success() {
        when(stockRepository.findById("prod-1")).thenReturn(Optional.of(item1Stock));
        when(stockRepository.save(any(Stock.class))).thenReturn(item1Stock);

        assertDoesNotThrow(() -> inventoryService.releaseStock(command));

        assertEquals(12, item1Stock.getQuantity()); // 10 + 2
        verify(stockRepository, times(1)).save(item1Stock);
    }

    @Test
    void getBulkStock_Success() {
        List<String> ids = List.of("prod-1", "prod-2");
        when(stockRepository.findAllByProductIdsIn(ids)).thenReturn(List.of(item1Stock));

        Map<String, Integer> result = inventoryService.getBulkStock(ids);

        assertEquals(2, result.size());
        assertEquals(10, result.get("prod-1"));
        assertEquals(0, result.get("prod-2")); // Unmapped should fallback to 0
    }

    @Test
    void updateStock_ExistingProduct_UpdatesQuantity() {
        when(stockRepository.findById("prod-1")).thenReturn(Optional.of(item1Stock));

        inventoryService.updateStock("prod-1", 50);

        assertEquals(50, item1Stock.getQuantity());
        verify(stockRepository, times(1)).save(item1Stock);
    }

    @Test
    void updateStock_NewProduct_CreatesStock() {
        when(stockRepository.findById("prod-abc")).thenReturn(Optional.empty());

        inventoryService.updateStock("prod-abc", 15);

        verify(stockRepository, times(1)).save(argThat(stock -> 
                "prod-abc".equals(stock.getProductId()) && stock.getQuantity() == 15
        ));
    }
}
