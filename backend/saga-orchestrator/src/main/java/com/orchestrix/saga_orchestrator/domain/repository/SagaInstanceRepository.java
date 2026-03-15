package com.orchestrix.saga_orchestrator.domain.repository;

import com.orchestrix.saga_orchestrator.domain.model.SagaInstance;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface SagaInstanceRepository extends JpaRepository<SagaInstance, String> {

    // We will use this to find the Saga when Payment or Inventory replies!
    Optional<SagaInstance> findByOrderId(String orderId);
}