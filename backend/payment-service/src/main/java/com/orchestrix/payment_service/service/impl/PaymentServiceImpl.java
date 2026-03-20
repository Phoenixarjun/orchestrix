package com.orchestrix.payment_service.service.impl;

import com.orchestrix.payment_service.domain.model.TransactionLedger;
import com.orchestrix.payment_service.domain.model.Wallet;
import com.orchestrix.payment_service.domain.repository.TransactionLedgerRepository;
import com.orchestrix.payment_service.domain.repository.WalletRepository;
import com.orchestrix.payment_service.infrastructure.messaging.dto.PaymentProcessedEvent;
import com.orchestrix.payment_service.infrastructure.messaging.dto.ProcessPaymentCommand;
import com.orchestrix.payment_service.service.PaymentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentServiceImpl implements PaymentService {

    private final WalletRepository walletRepository;
    private final TransactionLedgerRepository ledgerRepository;

    @Override
    @Transactional
    public PaymentProcessedEvent process(ProcessPaymentCommand command) {
        log.info("[PAYMENT_SVC] [PROCESS_PAYMENT] | action=\"evaluate_funds\" entity=\"Order\" entity_id=\"{}\" amount=\"{}\" customer_id=\"{}\" status=\"PENDING\"",
                command.orderId(), command.totalAmount(), command.customerId());

        // 1. Fetch the Wallet with a PESSIMISTIC WRITE lock.
        //    This serialises concurrent checkouts for the same customer,
        //    preventing a double-spend where two threads read the same balance.
        Wallet wallet = walletRepository.findByIdWithLock(command.customerId()).orElse(null);

        // 2. Validate Wallet Exists
        if (wallet == null) {
            log.warn("[PAYMENT_SVC] [PROCESS_PAYMENT] | action=\"evaluate_funds\" entity=\"Order\" entity_id=\"{}\" status=\"FAILURE\" message=\"Wallet not found for customer\"", command.orderId());
            return new PaymentProcessedEvent(command.orderId(), false, "Declined: Unregistered Wallet");
        }

        // 3. Validate Sufficient Funds
        if (wallet.getBalance().compareTo(command.totalAmount()) < 0) {
            log.warn("[PAYMENT_SVC] [PROCESS_PAYMENT] | action=\"evaluate_funds\" entity=\"Order\" entity_id=\"{}\" status=\"FAILURE\" message=\"Insufficient funds. Balance: {}, Required: {}\"",
                    command.orderId(), wallet.getBalance(), command.totalAmount());
            return new PaymentProcessedEvent(command.orderId(), false, "Declined: Insufficient Funds");
        }

        // 4. Deduct Funds
        wallet.setBalance(wallet.getBalance().subtract(command.totalAmount()));
        walletRepository.save(wallet);

        // 5. Create Immutable Ledger Entry (DEBIT)
        TransactionLedger ledger = TransactionLedger.builder()
                .customerId(command.customerId())
                .amount(command.totalAmount())
                .transactionType("DEBIT")
                .referenceId(command.orderId())
                .status("SUCCESS")
                .build();
        ledgerRepository.save(ledger);

        log.info("[PAYMENT_SVC] [PROCESS_PAYMENT] | action=\"charge_wallet\" entity=\"Order\" entity_id=\"{}\" status=\"SUCCESS\" message=\"Payment approved and ledger updated\"", command.orderId());

        return new PaymentProcessedEvent(command.orderId(), true, "Approved: Transaction Successful");
    }
}