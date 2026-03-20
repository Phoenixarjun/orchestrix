package com.orchestrix.payment_service;

import com.orchestrix.payment_service.domain.model.FundRequest;
import com.orchestrix.payment_service.domain.model.FundRequest.FundRequestStatus;
import com.orchestrix.payment_service.domain.model.Wallet;
import com.orchestrix.payment_service.domain.repository.FundRequestRepository;
import com.orchestrix.payment_service.domain.repository.WalletRepository;
import com.orchestrix.payment_service.service.impl.FundRequestServiceImpl;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FundRequestServiceImplTest {

    @Mock
    private FundRequestRepository fundRequestRepository;

    @Mock
    private WalletRepository walletRepository;

    @InjectMocks
    private FundRequestServiceImpl fundRequestService;

    @Nested
    @DisplayName("createRequest()")
    class CreateRequest {

        @Test
        @DisplayName("should create fund request with PENDING status")
        void shouldCreateFundRequestWithPendingStatus() {
            String customerId = "cust-fund-001";
            BigDecimal amount = new BigDecimal("500.00");

            when(fundRequestRepository.save(any(FundRequest.class))).thenAnswer(inv -> {
                FundRequest req = inv.getArgument(0);
                return req;
            });

            FundRequest result = fundRequestService.createRequest(customerId, amount);

            assertThat(result.getCustomerId()).isEqualTo(customerId);
            assertThat(result.getRequestedAmount()).isEqualByComparingTo(amount);
            assertThat(result.getStatus()).isEqualTo(FundRequestStatus.PENDING);

            ArgumentCaptor<FundRequest> captor = ArgumentCaptor.forClass(FundRequest.class);
            verify(fundRequestRepository).save(captor.capture());
            assertThat(captor.getValue().getStatus()).isEqualTo(FundRequestStatus.PENDING);
        }

        @Test
        @DisplayName("should throw IllegalArgumentException when amount is null")
        void shouldThrowWhenAmountIsNull() {
            assertThatThrownBy(() -> fundRequestService.createRequest("cust", null))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("greater than zero");
        }

        @ParameterizedTest
        @ValueSource(strings = {"0", "-1", "-100.00"})
        @DisplayName("should throw IllegalArgumentException for non-positive amounts")
        void shouldThrowForNonPositiveAmounts(String amountStr) {
            BigDecimal amount = new BigDecimal(amountStr);
            assertThatThrownBy(() -> fundRequestService.createRequest("cust", amount))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("greater than zero");
        }
    }

    @Nested
    @DisplayName("getPendingRequests()")
    class GetPendingRequests {

        @Test
        @DisplayName("should return all pending fund requests")
        void shouldReturnAllPendingFundRequests() {
            FundRequest req1 = FundRequest.builder()
                    .customerId("cust-1")
                    .requestedAmount(new BigDecimal("100.00"))
                    .status(FundRequestStatus.PENDING)
                    .build();
            FundRequest req2 = FundRequest.builder()
                    .customerId("cust-2")
                    .requestedAmount(new BigDecimal("200.00"))
                    .status(FundRequestStatus.PENDING)
                    .build();

            when(fundRequestRepository.findByStatus(FundRequestStatus.PENDING))
                    .thenReturn(List.of(req1, req2));

            List<FundRequest> result = fundRequestService.getPendingRequests();

            assertThat(result).hasSize(2);
            verify(fundRequestRepository).findByStatus(FundRequestStatus.PENDING);
        }
    }

    @Nested
    @DisplayName("approveRequest()")
    class ApproveRequest {

        @Test
        @DisplayName("should approve request and fund existing wallet")
        void shouldApproveRequestAndFundExistingWallet() {
            UUID requestId = UUID.randomUUID();
            String customerId = "cust-wallet-exists";
            BigDecimal requestedAmount = new BigDecimal("300.00");

            FundRequest request = FundRequest.builder()
                    .id(requestId)
                    .customerId(customerId)
                    .requestedAmount(requestedAmount)
                    .status(FundRequestStatus.PENDING)
                    .build();

            Wallet existingWallet = Wallet.builder()
                    .customerId(customerId)
                    .balance(new BigDecimal("200.00"))
                    .build();

            when(fundRequestRepository.findById(requestId)).thenReturn(Optional.of(request));
            when(walletRepository.findById(customerId)).thenReturn(Optional.of(existingWallet));
            when(fundRequestRepository.save(any(FundRequest.class))).thenAnswer(inv -> inv.getArgument(0));
            when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));

            FundRequest result = fundRequestService.approveRequest(requestId, null);

            assertThat(result.getStatus()).isEqualTo(FundRequestStatus.APPROVED);

            ArgumentCaptor<Wallet> walletCaptor = ArgumentCaptor.forClass(Wallet.class);
            verify(walletRepository).save(walletCaptor.capture());
            assertThat(walletCaptor.getValue().getBalance())
                    .isEqualByComparingTo(new BigDecimal("500.00"));
        }

        @Test
        @DisplayName("should approve request and lazily create wallet for new customer")
        void shouldApproveRequestAndLazilyCreateWalletForNewCustomer() {
            UUID requestId = UUID.randomUUID();
            String newCustomerId = "cust-new-lazy";
            BigDecimal requestedAmount = new BigDecimal("1000.00");

            FundRequest request = FundRequest.builder()
                    .id(requestId)
                    .customerId(newCustomerId)
                    .requestedAmount(requestedAmount)
                    .status(FundRequestStatus.PENDING)
                    .build();

            when(fundRequestRepository.findById(requestId)).thenReturn(Optional.of(request));
            when(walletRepository.findById(newCustomerId)).thenReturn(Optional.empty());
            when(fundRequestRepository.save(any(FundRequest.class))).thenAnswer(inv -> inv.getArgument(0));
            when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));

            FundRequest result = fundRequestService.approveRequest(requestId, null);

            assertThat(result.getStatus()).isEqualTo(FundRequestStatus.APPROVED);

            ArgumentCaptor<Wallet> walletCaptor = ArgumentCaptor.forClass(Wallet.class);
            verify(walletRepository).save(walletCaptor.capture());
            Wallet savedWallet = walletCaptor.getValue();
            assertThat(savedWallet.getCustomerId()).isEqualTo(newCustomerId);
            assertThat(savedWallet.getBalance()).isEqualByComparingTo(requestedAmount);
        }

        @Test
        @DisplayName("should approve with custom approved amount when provided")
        void shouldApproveWithCustomApprovedAmountWhenProvided() {
            UUID requestId = UUID.randomUUID();
            String customerId = "cust-partial";
            BigDecimal requestedAmount = new BigDecimal("1000.00");
            BigDecimal approvedAmount = new BigDecimal("500.00");

            FundRequest request = FundRequest.builder()
                    .id(requestId)
                    .customerId(customerId)
                    .requestedAmount(requestedAmount)
                    .status(FundRequestStatus.PENDING)
                    .build();

            Wallet wallet = Wallet.builder()
                    .customerId(customerId)
                    .balance(BigDecimal.ZERO)
                    .build();

            when(fundRequestRepository.findById(requestId)).thenReturn(Optional.of(request));
            when(walletRepository.findById(customerId)).thenReturn(Optional.of(wallet));
            when(fundRequestRepository.save(any(FundRequest.class))).thenAnswer(inv -> inv.getArgument(0));
            when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));

            FundRequest result = fundRequestService.approveRequest(requestId, approvedAmount);

            ArgumentCaptor<Wallet> walletCaptor = ArgumentCaptor.forClass(Wallet.class);
            verify(walletRepository).save(walletCaptor.capture());
            assertThat(walletCaptor.getValue().getBalance())
                    .isEqualByComparingTo(approvedAmount);
        }

        @Test
        @DisplayName("should throw when fund request not found")
        void shouldThrowWhenFundRequestNotFound() {
            UUID unknownId = UUID.randomUUID();

            when(fundRequestRepository.findById(unknownId)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> fundRequestService.approveRequest(unknownId, null))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("not found");
        }

        @Test
        @DisplayName("should throw when request already approved")
        void shouldThrowWhenRequestAlreadyApproved() {
            UUID requestId = UUID.randomUUID();

            FundRequest request = FundRequest.builder()
                    .id(requestId)
                    .customerId("cust")
                    .requestedAmount(new BigDecimal("100"))
                    .status(FundRequestStatus.APPROVED)
                    .build();

            when(fundRequestRepository.findById(requestId)).thenReturn(Optional.of(request));

            assertThatThrownBy(() -> fundRequestService.approveRequest(requestId, null))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("PENDING");
        }
    }

    @Nested
    @DisplayName("rejectRequest()")
    class RejectRequest {

        @Test
        @DisplayName("should reject PENDING fund request")
        void shouldRejectPendingFundRequest() {
            UUID requestId = UUID.randomUUID();

            FundRequest request = FundRequest.builder()
                    .id(requestId)
                    .customerId("cust-reject")
                    .requestedAmount(new BigDecimal("250.00"))
                    .status(FundRequestStatus.PENDING)
                    .build();

            when(fundRequestRepository.findById(requestId)).thenReturn(Optional.of(request));
            when(fundRequestRepository.save(any(FundRequest.class))).thenAnswer(inv -> inv.getArgument(0));

            FundRequest result = fundRequestService.rejectRequest(requestId);

            assertThat(result.getStatus()).isEqualTo(FundRequestStatus.REJECTED);
            verify(walletRepository, never()).save(any());
        }

        @Test
        @DisplayName("should throw when rejecting non-PENDING request")
        void shouldThrowWhenRejectingNonPendingRequest() {
            UUID requestId = UUID.randomUUID();

            FundRequest request = FundRequest.builder()
                    .id(requestId)
                    .customerId("cust")
                    .requestedAmount(new BigDecimal("100"))
                    .status(FundRequestStatus.REJECTED)
                    .build();

            when(fundRequestRepository.findById(requestId)).thenReturn(Optional.of(request));

            assertThatThrownBy(() -> fundRequestService.rejectRequest(requestId))
                    .isInstanceOf(IllegalArgumentException.class);
        }
    }
}
