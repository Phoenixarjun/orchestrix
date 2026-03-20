package com.orchestrix.payment_service;

import com.orchestrix.payment_service.domain.model.TransactionLedger;
import com.orchestrix.payment_service.domain.model.Wallet;
import com.orchestrix.payment_service.domain.repository.TransactionLedgerRepository;
import com.orchestrix.payment_service.domain.repository.WalletRepository;
import com.orchestrix.payment_service.service.impl.WalletServiceImpl;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WalletServiceImplTest {

    @Mock
    private WalletRepository walletRepository;

    @Mock
    private TransactionLedgerRepository ledgerRepository;

    @InjectMocks
    private WalletServiceImpl walletService;

    @Nested
    @DisplayName("getWallet()")
    class GetWallet {

        @Test
        @DisplayName("should return existing wallet for known customer")
        void shouldReturnExistingWalletForKnownCustomer() {
            String customerId = "cust-known";
            Wallet existingWallet = Wallet.builder()
                    .customerId(customerId)
                    .balance(new BigDecimal("750.00"))
                    .build();

            when(walletRepository.findById(customerId)).thenReturn(Optional.of(existingWallet));

            Wallet result = walletService.getWallet(customerId);

            assertThat(result.getCustomerId()).isEqualTo(customerId);
            assertThat(result.getBalance()).isEqualByComparingTo(new BigDecimal("750.00"));
            verify(walletRepository, never()).save(any());
        }

        @Test
        @DisplayName("should lazily create wallet with zero balance for unknown customer")
        void shouldLazilyCreateWalletForUnknownCustomer() {
            String newCustomerId = "cust-new";

            when(walletRepository.findById(newCustomerId)).thenReturn(Optional.empty());
            when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));

            Wallet result = walletService.getWallet(newCustomerId);

            assertThat(result.getCustomerId()).isEqualTo(newCustomerId);
            assertThat(result.getBalance()).isEqualByComparingTo(BigDecimal.ZERO);

            ArgumentCaptor<Wallet> captor = ArgumentCaptor.forClass(Wallet.class);
            verify(walletRepository).save(captor.capture());
            assertThat(captor.getValue().getCustomerId()).isEqualTo(newCustomerId);
        }
    }

    @Nested
    @DisplayName("fundWallet()")
    class FundWallet {

        @Test
        @DisplayName("should credit wallet and create ledger entry")
        void shouldCreditWalletAndCreateLedgerEntry() {
            String customerId = "cust-fund";
            BigDecimal initialBalance = new BigDecimal("200.00");
            BigDecimal fundAmount = new BigDecimal("300.00");

            Wallet wallet = Wallet.builder()
                    .customerId(customerId)
                    .balance(initialBalance)
                    .build();

            when(walletRepository.findById(customerId)).thenReturn(Optional.of(wallet));
            when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
            when(ledgerRepository.save(any(TransactionLedger.class))).thenAnswer(inv -> inv.getArgument(0));

            Wallet result = walletService.fundWallet(customerId, fundAmount, "ADMIN_FUND");

            assertThat(result.getBalance())
                    .isEqualByComparingTo(new BigDecimal("500.00"));

            ArgumentCaptor<TransactionLedger> ledgerCaptor = ArgumentCaptor.forClass(TransactionLedger.class);
            verify(ledgerRepository).save(ledgerCaptor.capture());
            TransactionLedger ledger = ledgerCaptor.getValue();
            assertThat(ledger.getTransactionType()).isEqualTo("CREDIT");
            assertThat(ledger.getAmount()).isEqualByComparingTo(fundAmount);
            assertThat(ledger.getStatus()).isEqualTo("SUCCESS");
            assertThat(ledger.getReferenceId()).startsWith("FUND_");
        }

        @Test
        @DisplayName("should throw IllegalArgumentException for zero or negative amounts")
        void shouldThrowForZeroOrNegativeAmounts() {
            assertThatThrownBy(() -> walletService.fundWallet("cust", BigDecimal.ZERO, "SOURCE"))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("greater than zero");

            assertThatThrownBy(() -> walletService.fundWallet("cust", new BigDecimal("-50.00"), "SOURCE"))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("greater than zero");
        }

        @Test
        @DisplayName("should fund newly created wallet")
        void shouldFundNewlyCreatedWallet() {
            String customerId = "cust-brand-new";
            BigDecimal fundAmount = new BigDecimal("1000.00");

            when(walletRepository.findById(customerId)).thenReturn(Optional.empty());
            when(walletRepository.save(any(Wallet.class)))
                    .thenAnswer(inv -> inv.getArgument(0));
            when(ledgerRepository.save(any(TransactionLedger.class))).thenAnswer(inv -> inv.getArgument(0));

            Wallet result = walletService.fundWallet(customerId, fundAmount, "INITIAL_DEPOSIT");

            assertThat(result.getBalance()).isEqualByComparingTo(fundAmount);
            verify(walletRepository, times(2)).save(any(Wallet.class));
        }
    }

    @Nested
    @DisplayName("getHistory()")
    class GetHistory {

        @Test
        @DisplayName("should return transaction history ordered by createdAt descending")
        void shouldReturnTransactionHistoryDescending() {
            String customerId = "cust-history";

            TransactionLedger ledger1 = TransactionLedger.builder()
                    .customerId(customerId)
                    .amount(new BigDecimal("100.00"))
                    .transactionType("CREDIT")
                    .referenceId("REF-1")
                    .status("SUCCESS")
                    .build();

            TransactionLedger ledger2 = TransactionLedger.builder()
                    .customerId(customerId)
                    .amount(new BigDecimal("50.00"))
                    .transactionType("DEBIT")
                    .referenceId("REF-2")
                    .status("SUCCESS")
                    .build();

            when(ledgerRepository.findByCustomerIdOrderByCreatedAtDesc(customerId))
                    .thenReturn(List.of(ledger2, ledger1));

            List<TransactionLedger> result = walletService.getHistory(customerId);

            assertThat(result).hasSize(2);
            assertThat(result.get(0).getTransactionType()).isEqualTo("DEBIT");
            verify(ledgerRepository).findByCustomerIdOrderByCreatedAtDesc(customerId);
        }
    }
}
