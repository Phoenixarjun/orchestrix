package com.orchestrix.payment_service.service;

import com.orchestrix.payment_service.domain.model.FundRequest;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public interface FundRequestService {
    FundRequest createRequest(String customerId, BigDecimal requestedAmount);
    List<FundRequest> getPendingRequests();
    FundRequest approveRequest(UUID requestId, BigDecimal approvedAmount);
    FundRequest rejectRequest(UUID requestId);
    FundRequest getRequestById(UUID requestId);
}