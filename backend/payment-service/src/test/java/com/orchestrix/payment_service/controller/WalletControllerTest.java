package com.orchestrix.payment_service.controller;

import com.orchestrix.payment_service.domain.model.FundRequest;
import com.orchestrix.payment_service.domain.model.FundRequest.FundRequestStatus;
import com.orchestrix.payment_service.domain.model.TransactionLedger;
import com.orchestrix.payment_service.domain.model.Wallet;
import com.orchestrix.payment_service.service.FundRequestService;
import com.orchestrix.payment_service.service.WalletService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("WalletController Tests")
class WalletControllerTest {

    @Mock
    private WalletService walletService;

    @Mock
    private FundRequestService fundRequestService;

    @InjectMocks
    private WalletController walletController;

    @Test
    @DisplayName("should return wallet balance for valid customer")
    void shouldReturnWalletBalance() {
        String customerId = "cust-123";
        Wallet wallet = Wallet.builder()
                .customerId(customerId)
                .balance(new BigDecimal("500.00"))
                .build();

        when(walletService.getWallet(customerId)).thenReturn(wallet);

        ResponseEntity<Wallet> response = walletController.getBalance(customerId, customerId, "USER");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getBalance()).isEqualByComparingTo(new BigDecimal("500.00"));
    }

    @Test
    @DisplayName("should return transaction history for valid customer")
    void shouldReturnTransactionHistory() {
        String customerId = "cust-123";
        TransactionLedger tx = TransactionLedger.builder()
                .id("tx-1")
                .customerId(customerId)
                .amount(new BigDecimal("100.00"))
                .transactionType("DEPOSIT")
                .status("COMPLETED")
                .build();

        when(walletService.getHistory(customerId)).thenReturn(List.of(tx));

        ResponseEntity<List<TransactionLedger>> response = walletController.getHistory(customerId, customerId, "USER");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).hasSize(1);
    }

    @Test
    @DisplayName("should allow ADMIN to fund wallet with positive amount")
    void shouldAllowAdminToFundWallet() {
        String customerId = "cust-123";
        Wallet wallet = Wallet.builder()
                .customerId(customerId)
                .balance(new BigDecimal("1000.00"))
                .build();

        when(walletService.fundWallet(eq(customerId), any(BigDecimal.class), eq("ADMIN_FUND")))
                .thenReturn(wallet);

        ResponseEntity<Wallet> response = walletController.fundWallet(customerId, new BigDecimal("500.00"), "ADMIN_FUND", "ADMIN");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    @DisplayName("should return 403 when non-admin tries to fund wallet")
    void shouldReturn403WhenNonAdminFundsWallet() {
        ResponseEntity<Wallet> response = walletController.fundWallet("cust-123", new BigDecimal("100.00"), "CREDIT_CARD", "USER");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    @DisplayName("should create fund request with valid user ID")
    void shouldCreateFundRequest() {
        String userId = "cust-123";
        FundRequest request = FundRequest.builder()
                .id(UUID.randomUUID())
                .customerId(userId)
                .requestedAmount(new BigDecimal("500.00"))
                .status(FundRequestStatus.PENDING)
                .createdAt(Instant.now())
                .build();

        when(fundRequestService.createRequest(eq(userId), any(BigDecimal.class))).thenReturn(request);

        ResponseEntity<?> response = walletController.createFundRequest(
                Map.of("requestedAmount", 500),
                userId
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    @DisplayName("should return 400 when X-User-Id header is missing")
    void shouldReturn400WhenUserIdHeaderMissing() {
        ResponseEntity<?> response = walletController.createFundRequest(
                Map.of("requestedAmount", 500),
                null
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    @DisplayName("should return 400 when requestedAmount is invalid")
    void shouldReturn400WhenInvalidAmount() {
        ResponseEntity<?> response = walletController.createFundRequest(
                Map.of("requestedAmount", "invalid"),
                "cust-123"
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    @DisplayName("should return pending requests for ADMIN role")
    void shouldReturnPendingRequestsForAdmin() {
        FundRequest request = FundRequest.builder()
                .id(UUID.randomUUID())
                .customerId("cust-1")
                .requestedAmount(new BigDecimal("100.00"))
                .status(FundRequestStatus.PENDING)
                .createdAt(Instant.now())
                .build();

        when(fundRequestService.getPendingRequests()).thenReturn(List.of(request));

        ResponseEntity<?> response = walletController.getPendingFundRequests("ROLE_ADMIN");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    @DisplayName("should return 403 when non-admin tries to get pending requests")
    void shouldReturn403ForNonAdminPendingRequests() {
        ResponseEntity<?> response = walletController.getPendingFundRequests("USER");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    @DisplayName("should approve fund request for ADMIN role")
    void shouldApproveFundRequest() {
        UUID requestId = UUID.randomUUID();
        FundRequest request = FundRequest.builder()
                .id(requestId)
                .customerId("cust-1")
                .requestedAmount(new BigDecimal("100.00"))
                .status(FundRequestStatus.APPROVED)
                .createdAt(Instant.now())
                .build();

        when(fundRequestService.approveRequest(eq(requestId), any())).thenReturn(request);

        ResponseEntity<?> response = walletController.approveFundRequest(requestId, new BigDecimal("100.00"), "ROLE_ADMIN");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    @DisplayName("should reject fund request for ADMIN role")
    void shouldRejectFundRequest() {
        UUID requestId = UUID.randomUUID();
        FundRequest request = FundRequest.builder()
                .id(requestId)
                .customerId("cust-1")
                .requestedAmount(new BigDecimal("100.00"))
                .status(FundRequestStatus.REJECTED)
                .createdAt(Instant.now())
                .build();

        when(fundRequestService.rejectRequest(requestId)).thenReturn(request);

        ResponseEntity<?> response = walletController.rejectFundRequest(requestId, "ROLE_ADMIN");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    @DisplayName("should return 403 when non-admin tries to approve request")
    void shouldReturn403ForNonAdminApprove() {
        ResponseEntity<?> response = walletController.approveFundRequest(
                UUID.randomUUID(), new BigDecimal("100.00"), "USER"
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    @DisplayName("should return 403 when non-admin tries to reject request")
    void shouldReturn403ForNonAdminReject() {
        ResponseEntity<?> response = walletController.rejectFundRequest(
                UUID.randomUUID(), "USER"
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    @DisplayName("should throw ResponseStatusException when user accesses another wallet")
    void shouldThrowExceptionWhenAccessingOtherWallet() {
        org.junit.jupiter.api.Assertions.assertThrows(ResponseStatusException.class, () -> {
            walletController.getBalance("cust-1", "cust-2", "USER");
        });
    }

    @Test
    @DisplayName("should allow ADMIN to access any wallet")
    void shouldAllowAdminToAccessAnyWallet() {
        Wallet wallet = Wallet.builder()
                .customerId("cust-1")
                .balance(new BigDecimal("100.00"))
                .build();

        when(walletService.getWallet("cust-1")).thenReturn(wallet);

        ResponseEntity<Wallet> response = walletController.getBalance("cust-1", "cust-2", "ADMIN");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    @DisplayName("should return 400 when approving non-existent request")
    void shouldReturn400WhenApprovingNonExistentRequest() {
        UUID requestId = UUID.randomUUID();
        when(fundRequestService.approveRequest(eq(requestId), any()))
                .thenThrow(new IllegalArgumentException("Request not found"));

        ResponseEntity<?> response = walletController.approveFundRequest(requestId, new BigDecimal("100.00"), "ROLE_ADMIN");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    @DisplayName("should return 400 when rejecting non-existent request")
    void shouldReturn400WhenRejectingNonExistentRequest() {
        UUID requestId = UUID.randomUUID();
        when(fundRequestService.rejectRequest(requestId))
                .thenThrow(new IllegalArgumentException("Request not found"));

        ResponseEntity<?> response = walletController.rejectFundRequest(requestId, "ROLE_ADMIN");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }
}
