package com.orchestrix.payment_service.domain.repository;

import com.orchestrix.payment_service.domain.model.TransactionLedger;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TransactionLedgerRepository extends JpaRepository<TransactionLedger, String> {
    List<TransactionLedger> findByCustomerIdOrderByCreatedAtDesc(String customerId);
}