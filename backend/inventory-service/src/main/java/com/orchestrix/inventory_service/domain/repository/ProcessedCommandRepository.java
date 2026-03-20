package com.orchestrix.inventory_service.domain.repository;

import com.orchestrix.inventory_service.domain.model.ProcessedCommand;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProcessedCommandRepository extends JpaRepository<ProcessedCommand, Long> {
}
