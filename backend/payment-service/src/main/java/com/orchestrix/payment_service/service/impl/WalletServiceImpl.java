package com.orchestrix.payment_service.service.impl;

import com.orchestrix.payment_service.domain.model.TransactionLedger;
import com.orchestrix.payment_service.domain.model.Wallet;
import com.orchestrix.payment_service.domain.repository.TransactionLedgerRepository;
import com.orchestrix.payment_service.domain.repository.WalletRepository;
import com.orchestrix.payment_service.service.WalletService;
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
public class WalletServiceImpl implements WalletService {

    private final WalletRepository walletRepository;
    private final TransactionLedgerRepository ledgerRepository;

    @Override
    public Wallet getWallet(String customerId) {
        return walletRepository.findById(customerId)
                .orElseGet(() -> {
                    Wallet newWallet = Wallet.builder()
                            .customerId(customerId)
                            .balance(BigDecimal.ZERO)
                            .build();
                    return walletRepository.save(newWallet);
                });
    }

    @Override
    @Transactional
    public Wallet fundWallet(String customerId, BigDecimal amount, String source) {
        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Funding amount must be greater than zero");
        }

        // 1. Get or create wallet
        Wallet wallet = getWallet(customerId);

        // 2. Add funds
        wallet.setBalance(wallet.getBalance().add(amount));
        walletRepository.save(wallet);

        // 3. Create Immutable Ledger Entry
        TransactionLedger ledger = TransactionLedger.builder()
                .customerId(customerId)
                .amount(amount)
                .transactionType("CREDIT")
                .referenceId("FUND_" + UUID.randomUUID().toString().substring(0, 8))
                .status("SUCCESS")
                .build();
        ledgerRepository.save(ledger);

        log.info("[WALLET] | action=\"fund_wallet\" customer_id=\"{}\" amount=\"{}\" source=\"{}\" status=\"SUCCESS\"", customerId, amount, source);
        return wallet;
    }

    @Override
    public List<TransactionLedger> getHistory(String customerId) {
        return ledgerRepository.findByCustomerIdOrderByCreatedAtDesc(customerId);
    }
}