package com.orchestrix.payment_service.controller;

import com.orchestrix.payment_service.domain.model.TransactionLedger;
import com.orchestrix.payment_service.domain.model.Wallet;
import com.orchestrix.payment_service.service.WalletService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/wallets")
@RequiredArgsConstructor
public class WalletController {

    private final WalletService walletService;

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