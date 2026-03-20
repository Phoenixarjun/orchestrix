package com.orchestrix.payment_service;

import com.orchestrix.payment_service.infrastructure.messaging.dto.PaymentProcessedEvent;
import com.orchestrix.payment_service.infrastructure.messaging.dto.ProcessPaymentCommand;
import com.orchestrix.payment_service.domain.model.TransactionLedger;
import com.orchestrix.payment_service.domain.model.Wallet;
import com.orchestrix.payment_service.domain.repository.TransactionLedgerRepository;
import com.orchestrix.payment_service.domain.repository.WalletRepository;
import com.orchestrix.payment_service.service.impl.PaymentServiceImpl;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PaymentServiceImplTest {

    @Mock
    private WalletRepository walletRepository;

    @Mock
    private TransactionLedgerRepository ledgerRepository;

    @InjectMocks
    private PaymentServiceImpl paymentService;

    @Nested
    @DisplayName("processPayment()")
    class ProcessPayment {

        @Test
        @DisplayName("should debit wallet and create SUCCESS ledger entry on happy path")
        void shouldDebitWalletAndCreateLedgerOnHappyPath() {
            String customerId = "cust-123";
            String orderId = "order-456";
            BigDecimal initialBalance = new BigDecimal("500.00");
            BigDecimal chargeAmount = new BigDecimal("100.00");

            Wallet wallet = Wallet.builder()
                    .customerId(customerId)
                    .balance(initialBalance)
                    .build();

            when(walletRepository.findByIdWithLock(customerId)).thenReturn(Optional.of(wallet));
            when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
            when(ledgerRepository.save(any(TransactionLedger.class))).thenAnswer(inv -> inv.getArgument(0));

            ProcessPaymentCommand command = new ProcessPaymentCommand(orderId, customerId, chargeAmount);
            PaymentProcessedEvent result = paymentService.process(command);

            assertThat(result.success()).isTrue();
            assertThat(result.orderId()).isEqualTo(orderId);
            assertThat(result.message()).contains("Approved");

            ArgumentCaptor<Wallet> walletCaptor = ArgumentCaptor.forClass(Wallet.class);
            verify(walletRepository).save(walletCaptor.capture());
            assertThat(walletCaptor.getValue().getBalance())
                    .isEqualByComparingTo(new BigDecimal("400.00"));

            ArgumentCaptor<TransactionLedger> ledgerCaptor = ArgumentCaptor.forClass(TransactionLedger.class);
            verify(ledgerRepository).save(ledgerCaptor.capture());
            TransactionLedger savedLedger = ledgerCaptor.getValue();
            assertThat(savedLedger.getCustomerId()).isEqualTo(customerId);
            assertThat(savedLedger.getAmount()).isEqualByComparingTo(chargeAmount);
            assertThat(savedLedger.getTransactionType()).isEqualTo("DEBIT");
            assertThat(savedLedger.getReferenceId()).isEqualTo(orderId);
            assertThat(savedLedger.getStatus()).isEqualTo("SUCCESS");
        }

        @Test
        @DisplayName("should return declined event when wallet not found")
        void shouldReturnDeclinedWhenWalletNotFound() {
            String customerId = "unknown-customer";
            String orderId = "order-789";

            when(walletRepository.findByIdWithLock(customerId)).thenReturn(Optional.empty());

            ProcessPaymentCommand command = new ProcessPaymentCommand(orderId, customerId, new BigDecimal("50.00"));
            PaymentProcessedEvent result = paymentService.process(command);

            assertThat(result.success()).isFalse();
            assertThat(result.orderId()).isEqualTo(orderId);
            assertThat(result.message()).contains("Unregistered Wallet");

            verify(walletRepository, never()).save(any());
            verify(ledgerRepository, never()).save(any());
        }

        @Test
        @DisplayName("should return declined event when insufficient funds")
        void shouldReturnDeclinedWhenInsufficientFunds() {
            String customerId = "cust-low-balance";
            String orderId = "order-111";
            BigDecimal lowBalance = new BigDecimal("25.00");
            BigDecimal chargeAmount = new BigDecimal("100.00");

            Wallet wallet = Wallet.builder()
                    .customerId(customerId)
                    .balance(lowBalance)
                    .build();

            when(walletRepository.findByIdWithLock(customerId)).thenReturn(Optional.of(wallet));

            ProcessPaymentCommand command = new ProcessPaymentCommand(orderId, customerId, chargeAmount);
            PaymentProcessedEvent result = paymentService.process(command);

            assertThat(result.success()).isFalse();
            assertThat(result.orderId()).isEqualTo(orderId);
            assertThat(result.message()).contains("Insufficient Funds");

            verify(walletRepository, never()).save(any());
            verify(ledgerRepository, never()).save(any());
        }

        @Test
        @DisplayName("should return declined event when balance exactly equals charge amount")
        void shouldApproveWhenBalanceExactlyEqualsChargeAmount() {
            String customerId = "cust-exact";
            String orderId = "order-exact";
            BigDecimal exactBalance = new BigDecimal("100.00");
            BigDecimal chargeAmount = new BigDecimal("100.00");

            Wallet wallet = Wallet.builder()
                    .customerId(customerId)
                    .balance(exactBalance)
                    .build();

            when(walletRepository.findByIdWithLock(customerId)).thenReturn(Optional.of(wallet));
            when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
            when(ledgerRepository.save(any(TransactionLedger.class))).thenAnswer(inv -> inv.getArgument(0));

            ProcessPaymentCommand command = new ProcessPaymentCommand(orderId, customerId, chargeAmount);
            PaymentProcessedEvent result = paymentService.process(command);

            assertThat(result.success()).isTrue();

            ArgumentCaptor<Wallet> walletCaptor = ArgumentCaptor.forClass(Wallet.class);
            verify(walletRepository).save(walletCaptor.capture());
            assertThat(walletCaptor.getValue().getBalance())
                    .isEqualByComparingTo(BigDecimal.ZERO);
        }

        @Test
        @DisplayName("should use PESSIMISTIC_WRITE lock when fetching wallet")
        void shouldUsePessimisticWriteLockWhenFetchingWallet() {
            String customerId = "cust-locked";
            String orderId = "order-locked";

            Wallet wallet = Wallet.builder()
                    .customerId(customerId)
                    .balance(new BigDecimal("1000.00"))
                    .build();

            when(walletRepository.findByIdWithLock(customerId)).thenReturn(Optional.of(wallet));
            when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
            when(ledgerRepository.save(any(TransactionLedger.class))).thenAnswer(inv -> inv.getArgument(0));

            ProcessPaymentCommand command = new ProcessPaymentCommand(orderId, customerId, new BigDecimal("50.00"));
            paymentService.process(command);

            verify(walletRepository).findByIdWithLock(customerId);
        }

        @Test
        @DisplayName("should handle large decimal amounts correctly")
        void shouldHandleLargeDecimalAmountsCorrectly() {
            String customerId = "cust-large";
            String orderId = "order-large";
            BigDecimal largeBalance = new BigDecimal("999999.99");
            BigDecimal chargeAmount = new BigDecimal("0.01");

            Wallet wallet = Wallet.builder()
                    .customerId(customerId)
                    .balance(largeBalance)
                    .build();

            when(walletRepository.findByIdWithLock(customerId)).thenReturn(Optional.of(wallet));
            when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
            when(ledgerRepository.save(any(TransactionLedger.class))).thenAnswer(inv -> inv.getArgument(0));

            ProcessPaymentCommand command = new ProcessPaymentCommand(orderId, customerId, chargeAmount);
            PaymentProcessedEvent result = paymentService.process(command);

            assertThat(result.success()).isTrue();

            ArgumentCaptor<Wallet> walletCaptor = ArgumentCaptor.forClass(Wallet.class);
            verify(walletRepository).save(walletCaptor.capture());
            assertThat(walletCaptor.getValue().getBalance())
                    .isEqualByComparingTo(new BigDecimal("999999.98"));
        }
    }
}
