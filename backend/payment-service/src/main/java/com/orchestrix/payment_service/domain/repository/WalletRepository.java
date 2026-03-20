package com.orchestrix.payment_service.domain.repository;

import com.orchestrix.payment_service.domain.model.Wallet;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface WalletRepository extends JpaRepository<Wallet, String> {

    /**
     * Fetches the wallet for the given customer ID while acquiring a PESSIMISTIC WRITE lock.
     * This prevents concurrent transactions from reading a stale balance,
     * eliminating the double-spend race condition during parallel checkouts.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT w FROM Wallet w WHERE w.id = :customerId")
    Optional<Wallet> findByIdWithLock(@Param("customerId") String customerId);
}