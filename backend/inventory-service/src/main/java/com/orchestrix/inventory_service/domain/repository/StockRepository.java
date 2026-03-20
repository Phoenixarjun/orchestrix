package com.orchestrix.inventory_service.domain.repository;

import com.orchestrix.inventory_service.domain.model.Stock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface StockRepository extends JpaRepository<Stock, String> {
    
    @Query("SELECT s FROM Stock s WHERE s.productId IN :productIds")
    List<Stock> findAllByProductIdsIn(@Param("productIds") List<String> productIds);
}
