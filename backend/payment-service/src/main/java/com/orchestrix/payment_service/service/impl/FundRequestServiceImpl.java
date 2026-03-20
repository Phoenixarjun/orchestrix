package com.orchestrix.payment_service.service.impl;

import com.orchestrix.payment_service.domain.model.FundRequest;
import com.orchestrix.payment_service.domain.model.FundRequest.FundRequestStatus;
import com.orchestrix.payment_service.domain.model.Wallet;
import com.orchestrix.payment_service.domain.repository.FundRequestRepository;
import com.orchestrix.payment_service.domain.repository.WalletRepository;
import com.orchestrix.payment_service.service.FundRequestService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class FundRequestServiceImpl implements FundRequestService {

    private final FundRequestRepository fundRequestRepository;
    private final WalletRepository walletRepository;

    @Override
    @Transactional
    public FundRequest createRequest(String customerId, BigDecimal requestedAmount) {
        if (requestedAmount == null || requestedAmount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Requested amount must be greater than zero");
        }

        FundRequest request = FundRequest.builder()
                .customerId(customerId)
                .requestedAmount(requestedAmount)
                .status(FundRequestStatus.PENDING)
                .build();

        FundRequest saved = fundRequestRepository.save(request);
        log.info("[FUND_REQUEST] action=\"create\" customer_id=\"{}\" amount=\"{}\" request_id=\"{}\"", 
                customerId, requestedAmount, saved.getId());
        return saved;
    }

    @Override
    public List<FundRequest> getPendingRequests() {
        return fundRequestRepository.findByStatus(FundRequestStatus.PENDING);
    }

    @Override
    @Transactional
    public FundRequest approveRequest(UUID requestId, BigDecimal approvedAmount) {
        FundRequest request = fundRequestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Fund request not found: " + requestId));

        if (request.getStatus() != FundRequestStatus.PENDING) {
            throw new IllegalArgumentException("Only PENDING requests can be approved");
        }

        BigDecimal amountToApprove = (approvedAmount != null && approvedAmount.compareTo(BigDecimal.ZERO) > 0)
                ? approvedAmount
                : request.getRequestedAmount();

        request.setStatus(FundRequestStatus.APPROVED);
        fundRequestRepository.save(request);

        Wallet wallet = walletRepository.findById(request.getCustomerId())
                .orElseGet(() -> Wallet.builder()
                        .customerId(request.getCustomerId())
                        .balance(BigDecimal.ZERO)
                        .build());
        
        wallet.setBalance(wallet.getBalance().add(amountToApprove));
        walletRepository.save(wallet);

        log.info("[FUND_REQUEST] action=\"approve\" request_id=\"{}\" customer_id=\"{}\" approved_amount=\"{}\"", 
                requestId, request.getCustomerId(), amountToApprove);

        return request;
    }

    @Override
    @Transactional
    public FundRequest rejectRequest(UUID requestId) {
        FundRequest request = fundRequestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Fund request not found: " + requestId));

        if (request.getStatus() != FundRequestStatus.PENDING) {
            throw new IllegalArgumentException("Only PENDING requests can be rejected");
        }

        request.setStatus(FundRequestStatus.REJECTED);
        FundRequest saved = fundRequestRepository.save(request);

        log.info("[FUND_REQUEST] action=\"reject\" request_id=\"{}\" customer_id=\"{}\"", 
                requestId, request.getCustomerId());

        return saved;
    }

    @Override
    public FundRequest getRequestById(UUID requestId) {
        return fundRequestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Fund request not found: " + requestId));
    }
}