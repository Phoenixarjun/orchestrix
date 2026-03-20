package com.orchestrix.payment_service.controller;

import com.orchestrix.payment_service.domain.model.FundRequest;
import com.orchestrix.payment_service.domain.model.TransactionLedger;
import com.orchestrix.payment_service.domain.model.Wallet;
import com.orchestrix.payment_service.service.FundRequestService;
import com.orchestrix.payment_service.service.WalletService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/wallets")
@RequiredArgsConstructor
public class WalletController {

    private final WalletService walletService;
    private final FundRequestService fundRequestService;

    @GetMapping("/{customerId}")
    public ResponseEntity<Wallet> getBalance(
            @PathVariable String customerId,
            @RequestHeader(value = "X-User-Id", required = false) String userId,
            @RequestHeader(value = "X-User-Role", required = false) String role) {
        
        validateAccess(customerId, userId, role);
        return ResponseEntity.ok(walletService.getWallet(customerId));
    }

    @GetMapping("/{customerId}/history")
    public ResponseEntity<List<TransactionLedger>> getHistory(
            @PathVariable String customerId,
            @RequestHeader(value = "X-User-Id", required = false) String userId,
            @RequestHeader(value = "X-User-Role", required = false) String role) {
        
        validateAccess(customerId, userId, role);
        return ResponseEntity.ok(walletService.getHistory(customerId));
    }

    @PostMapping("/{customerId}/fund")
    public ResponseEntity<Wallet> fundWallet(
            @PathVariable String customerId,
            @RequestParam BigDecimal amount,
            @RequestParam(defaultValue = "CREDIT_CARD") String source,
            @RequestHeader(value = "X-User-Role", required = false) String role) {
        
        // Only Admins can fund wallets arbitrarily through this endpoint
        if (role == null || !role.equals("ADMIN")) {
            return ResponseEntity.status(403).build();
        }
        
        return ResponseEntity.ok(walletService.fundWallet(customerId, amount, source));
    }

    @PostMapping("/requests")
    public ResponseEntity<?> createFundRequest(
            @RequestBody Map<String, Object> requestBody,
            @RequestHeader(value = "X-User-Id", required = false) String userId) {
        
        if (userId == null || userId.isBlank()) {
            return ResponseEntity.status(400).body(Map.of("error", "X-User-Id header is required"));
        }
        
        try {
            Object amountObj = requestBody.get("requestedAmount");
            BigDecimal requestedAmount;
            if (amountObj instanceof Number) {
                requestedAmount = new BigDecimal(amountObj.toString());
            } else {
                return ResponseEntity.status(400).body(Map.of("error", "requestedAmount must be a number"));
            }
            
            FundRequest request = fundRequestService.createRequest(userId, requestedAmount);
            return ResponseEntity.ok(Map.of(
                "id", request.getId().toString(),
                "customerId", request.getCustomerId(),
                "requestedAmount", request.getRequestedAmount(),
                "status", request.getStatus().name(),
                "createdAt", request.getCreatedAt().toString()
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(400).body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/requests/pending")
    public ResponseEntity<?> getPendingFundRequests(
            @RequestHeader(value = "X-User-Role", required = false) String role) {
        
        if (role == null || !role.equals("ROLE_ADMIN")) {
            return ResponseEntity.status(403).body(Map.of("error", "Access denied. Admin role required."));
        }
        
        List<FundRequest> requests = fundRequestService.getPendingRequests();
        List<Map<String, Object>> response = requests.stream()
            .map(r -> Map.<String, Object>of(
                "id", r.getId().toString(),
                "customerId", r.getCustomerId(),
                "requestedAmount", r.getRequestedAmount(),
                "status", r.getStatus().name(),
                "createdAt", r.getCreatedAt().toString()
            ))
            .toList();
        
        return ResponseEntity.ok(response);
    }

    @PutMapping("/requests/{requestId}/approve")
    public ResponseEntity<?> approveFundRequest(
            @PathVariable UUID requestId,
            @RequestParam(value = "approvedAmount", required = false) BigDecimal approvedAmount,
            @RequestHeader(value = "X-User-Role", required = false) String role) {
        
        if (role == null || !role.equals("ROLE_ADMIN")) {
            return ResponseEntity.status(403).body(Map.of("error", "Access denied. Admin role required."));
        }
        
        try {
            FundRequest request = fundRequestService.approveRequest(requestId, approvedAmount);
            return ResponseEntity.ok(Map.of(
                "id", request.getId().toString(),
                "customerId", request.getCustomerId(),
                "requestedAmount", request.getRequestedAmount(),
                "status", request.getStatus().name(),
                "createdAt", request.getCreatedAt().toString()
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(400).body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/requests/{requestId}/reject")
    public ResponseEntity<?> rejectFundRequest(
            @PathVariable UUID requestId,
            @RequestHeader(value = "X-User-Role", required = false) String role) {
        
        if (role == null || !role.equals("ROLE_ADMIN")) {
            return ResponseEntity.status(403).body(Map.of("error", "Access denied. Admin role required."));
        }
        
        try {
            FundRequest request = fundRequestService.rejectRequest(requestId);
            return ResponseEntity.ok(Map.of(
                "id", request.getId().toString(),
                "customerId", request.getCustomerId(),
                "requestedAmount", request.getRequestedAmount(),
                "status", request.getStatus().name(),
                "createdAt", request.getCreatedAt().toString()
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(400).body(Map.of("error", e.getMessage()));
        }
    }

    private void validateAccess(String customerId, String userId, String role) {
        if ("ADMIN".equals(role)) {
            return; // Admins can access any wallet
        }
        if (userId == null || !userId.equals(customerId)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN, "Access Denied: You cannot access someone else's wallet");
        }
    }
}