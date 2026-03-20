package com.orchestrix.payment_service.domain.repository;

import com.orchestrix.payment_service.domain.model.FundRequest;
import com.orchestrix.payment_service.domain.model.FundRequest.FundRequestStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface FundRequestRepository extends JpaRepository<FundRequest, UUID> {
    List<FundRequest> findByStatus(FundRequestStatus status);
    List<FundRequest> findByCustomerId(String customerId);
}