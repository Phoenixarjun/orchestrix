package com.orchestrix.auth_service.infrastructure.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<UserEntity, UUID> {
    Optional<UserEntity> findByEmail(String email);
    boolean existsByEmail(String email);

    Page<UserEntity> findByRole(String role, Pageable pageable);
    
    Page<UserEntity> findByRoleAndEmailContainingIgnoreCase(String role, String email, Pageable pageable);
}