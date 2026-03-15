package com.orchestrix.inventory_service.domain.repository;

import com.orchestrix.inventory_service.domain.model.Stock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface StockRepository extends JpaRepository<Stock, String> {
}