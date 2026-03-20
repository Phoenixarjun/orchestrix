package com.orchestrix.saga_orchestrator.domain.repository;

import com.orchestrix.saga_orchestrator.domain.model.ProcessedCommand;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProcessedCommandRepository extends JpaRepository<ProcessedCommand, Long> {
}
