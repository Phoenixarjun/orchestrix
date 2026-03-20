package com.orchestrix.inventory_service.controller;

import com.orchestrix.inventory_service.domain.model.Stock;
import com.orchestrix.inventory_service.domain.repository.StockRepository;
import com.orchestrix.inventory_service.service.InventoryService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(StockController.class)
class StockControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private StockRepository stockRepository;

    @MockitoBean
    private InventoryService inventoryService;

    @Test
    void getStock_Found_Returns200() throws Exception {
        Stock stock = Stock.builder()
                .productId("prod-123")
                .quantity(5)
                .build();
        
        when(stockRepository.findById("prod-123")).thenReturn(Optional.of(stock));

        mockMvc.perform(get("/api/inventory/prod-123"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.productId").value("prod-123"))
                .andExpect(jsonPath("$.quantity").value(5));
    }

    @Test
    void getStock_NotFound_Returns200WithZero() throws Exception {
        when(stockRepository.findById("prod-999")).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/inventory/prod-999"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.productId").value("prod-999"))
                .andExpect(jsonPath("$.quantity").value(0));
    }

    @Test
    void getBulkStock_Success() throws Exception {
        Map<String, Integer> bulkResponse = new HashMap<>();
        bulkResponse.put("p1", 10);
        bulkResponse.put("p2", 20);

        when(inventoryService.getBulkStock(List.of("p1", "p2"))).thenReturn(bulkResponse);

        mockMvc.perform(get("/api/inventory/bulk")
                        .param("productIds", "p1, p2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.p1").value(10))
                .andExpect(jsonPath("$.p2").value(20));
    }

    @Test
    void getBulkStock_ExceedsLimit_Returns400() throws Exception {
        // Create 101 comma separated IDs
        String invalidParam = String.join(",", java.util.Collections.nCopies(101, "p"));

        mockMvc.perform(get("/api/inventory/bulk")
                        .param("productIds", invalidParam))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Maximum 100 product IDs allowed"));
    }

    @Test
    void updateStock_Admin_Success() throws Exception {
        mockMvc.perform(put("/api/inventory/admin/prod-999")
                        .param("quantity", "100")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.productId").value("prod-999"))
                .andExpect(jsonPath("$.quantity").value(100));

        verify(inventoryService, times(1)).updateStock("prod-999", 100);
    }

    @Test
    void updateStock_NegativeQuantity_Returns400() throws Exception {
        mockMvc.perform(put("/api/inventory/admin/prod-999")
                        .param("quantity", "-5")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Quantity cannot be negative"));

        verify(inventoryService, never()).updateStock(anyString(), anyInt());
    }
}
