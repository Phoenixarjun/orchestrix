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
    public ResponseEntity<Wallet> getBalance(@PathVariable String customerId) {
        return ResponseEntity.ok(walletService.getWallet(customerId));
    }

    @GetMapping("/{customerId}/history")
    public ResponseEntity<List<TransactionLedger>> getHistory(@PathVariable String customerId) {
        return ResponseEntity.ok(walletService.getHistory(customerId));
    }

    @PostMapping("/{customerId}/fund")
    public ResponseEntity<Wallet> fundWallet(
            @PathVariable String customerId,
            @RequestParam BigDecimal amount,
            @RequestParam(defaultValue = "CREDIT_CARD") String source) {
        return ResponseEntity.ok(walletService.fundWallet(customerId, amount, source));
    }
}