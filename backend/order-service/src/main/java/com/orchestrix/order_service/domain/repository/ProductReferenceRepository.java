package com.orchestrix.order_service.domain.repository;


import com.orchestrix.order_service.domain.model.ProductReference;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductReferenceRepository extends JpaRepository<ProductReference, String> {
}