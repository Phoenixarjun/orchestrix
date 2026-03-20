package com.orchestrix.payment_service;

import com.orchestrix.payment_service.infrastructure.messaging.dto.PaymentProcessedEvent;
import com.orchestrix.payment_service.infrastructure.messaging.dto.ProcessPaymentCommand;
import com.orchestrix.payment_service.domain.model.Wallet;
import com.orchestrix.payment_service.domain.repository.TransactionLedgerRepository;
import com.orchestrix.payment_service.domain.repository.WalletRepository;
import com.orchestrix.payment_service.service.impl.PaymentServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Testcontainers
class PaymentServicePessimisticLockIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    PaymentServiceImpl paymentService;

    @Autowired
    WalletRepository walletRepository;

    @Autowired
    TransactionLedgerRepository ledgerRepository;

    @BeforeEach
    void setUp() {
        walletRepository.deleteAll();
        ledgerRepository.deleteAll();
    }

    @Test
    @DisplayName("concurrent processPayment() calls must not result in negative balance")
    void concurrentPayment_DoubleSpendPreventedByPessimisticLock() throws Exception {
        String customerId = "concurrent-cust-lock-test";
        BigDecimal initialBalance = new BigDecimal("500.00");
        BigDecimal chargePerAttempt = new BigDecimal("100.00");
        int threadCount = 8;

        Wallet wallet = Wallet.builder()
                .customerId(customerId)
                .balance(initialBalance)
                .build();
        walletRepository.save(wallet);

        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CountDownLatch startLatch = new CountDownLatch(1);
        List<Future<PaymentProcessedEvent>> futures = new ArrayList<>();

        for (int i = 0; i < threadCount; i++) {
            final int attempt = i;
            Future<PaymentProcessedEvent> future = executor.submit(() -> {
                startLatch.await();
                ProcessPaymentCommand command = new ProcessPaymentCommand(
                        "order-attempt-" + attempt,
                        customerId,
                        chargePerAttempt
                );
                return paymentService.process(command);
            });
            futures.add(future);
        }

        startLatch.countDown();

        List<PaymentProcessedEvent> results = futures.stream()
                .map(f -> {
                    try {
                        return f.get(15, TimeUnit.SECONDS);
                    } catch (Exception e) {
                        throw new RuntimeException(e);
                    }
                })
                .toList();

        executor.shutdown();
        assertThat(executor.awaitTermination(10, TimeUnit.SECONDS)).isTrue();

        long successCount = results.stream().filter(PaymentProcessedEvent::success).count();
        long declinedInsufficientFundsCount = results.stream()
                .filter(r -> !r.success() && r.message().contains("Insufficient Funds"))
                .count();

        assertThat(successCount)
                .as("Only up to 5 charges of $100 should succeed with $500 initial balance")
                .isLessThanOrEqualTo(5);

        assertThat(declinedInsufficientFundsCount + successCount)
                .isEqualTo(threadCount);

        Wallet finalWallet = walletRepository.findById(customerId).orElseThrow();
        assertThat(finalWallet.getBalance())
                .as("Wallet balance must never go negative")
                .isGreaterThanOrEqualTo(BigDecimal.ZERO);

        long expectedDebits = successCount;
        long actualDebits = ledgerRepository.findByCustomerIdOrderByCreatedAtDesc(customerId).stream()
                .filter(l -> l.getTransactionType().equals("DEBIT"))
                .count();
        assertThat(actualDebits)
                .as("Ledger debit count must match successful payment count")
                .isEqualTo(expectedDebits);
    }

    @Test
    @DisplayName("pessimistic lock query must be used and wallet balance must never go negative even under race conditions")
    void pessimisticLock_PreventNegativeBalance() throws Exception {
        String customerId = "race-customer-min";
        BigDecimal initialBalance = new BigDecimal("1.00");
        BigDecimal chargeAmount = new BigDecimal("1.00");
        int threadCount = 3;

        walletRepository.save(Wallet.builder()
                .customerId(customerId)
                .balance(initialBalance)
                .build());

        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CountDownLatch startLatch = new CountDownLatch(1);
        AtomicInteger successCount = new AtomicInteger(0);
        AtomicInteger failCount = new AtomicInteger(0);

        List<Runnable> tasks = new ArrayList<>();
        for (int i = 0; i < threadCount; i++) {
            final int attempt = i;
            tasks.add(() -> {
                try {
                    startLatch.await();
                    PaymentProcessedEvent result = paymentService.process(
                            new ProcessPaymentCommand("race-order-" + attempt, customerId, chargeAmount));
                    if (result.success()) {
                        successCount.incrementAndGet();
                    } else {
                        failCount.incrementAndGet();
                    }
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            });
        }

        for (Runnable task : tasks) {
            executor.submit(task);
        }
        startLatch.countDown();
        executor.shutdown();
        assertThat(executor.awaitTermination(10, TimeUnit.SECONDS)).isTrue();

        assertThat(successCount.get())
                .as("Only 1 payment of $1 should succeed with $1 initial balance")
                .isEqualTo(1);
        assertThat(failCount.get())
                .as("Remaining payments should be declined")
                .isEqualTo(threadCount - 1);

        Wallet finalWallet = walletRepository.findById(customerId).orElseThrow();
        assertThat(finalWallet.getBalance())
                .isGreaterThanOrEqualTo(BigDecimal.ZERO);
    }

    @Test
    @DisplayName("all concurrent calls should complete without throwing exceptions")
    void concurrentPayment_AllCallsCompleteWithoutException() throws Exception {
        String customerId = "exception-handling-cust";
        BigDecimal initialBalance = new BigDecimal("200.00");

        walletRepository.save(Wallet.builder()
                .customerId(customerId)
                .balance(initialBalance)
                .build());

        ExecutorService executor = Executors.newFixedThreadPool(5);
        CountDownLatch startLatch = new CountDownLatch(1);
        List<Future<PaymentProcessedEvent>> futures = new ArrayList<>();

        for (int i = 0; i < 5; i++) {
            final int attempt = i;
            Future<PaymentProcessedEvent> future = executor.submit(() -> {
                startLatch.await();
                return paymentService.process(new ProcessPaymentCommand(
                        "ex-order-" + attempt, customerId, new BigDecimal("50.00")));
            });
            futures.add(future);
        }

        startLatch.countDown();

        for (Future<PaymentProcessedEvent> f : futures) {
            assertThat(f.get(15, TimeUnit.SECONDS)).isNotNull();
        }

        executor.shutdown();
        assertThat(executor.awaitTermination(5, TimeUnit.SECONDS)).isTrue();
    }
}
