package com.orchestrix.payment_service.domain.repository;

import com.orchestrix.payment_service.domain.model.ProcessedCommand;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ProcessedCommandRepository extends JpaRepository<ProcessedCommand, String> {
}