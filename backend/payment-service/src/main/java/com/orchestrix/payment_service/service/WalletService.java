package com.orchestrix.payment_service.service;

import com.orchestrix.payment_service.domain.model.TransactionLedger;
import com.orchestrix.payment_service.domain.model.Wallet;

import java.math.BigDecimal;
import java.util.List;

public interface WalletService {
    Wallet getWallet(String customerId);
    Wallet fundWallet(String customerId, BigDecimal amount, String source);
    List<TransactionLedger> getHistory(String customerId);
}