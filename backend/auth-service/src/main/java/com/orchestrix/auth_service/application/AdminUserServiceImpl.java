package com.orchestrix.auth_service.application;

import com.orchestrix.auth_service.infrastructure.repository.UserEntity;
import com.orchestrix.auth_service.infrastructure.repository.UserRepository;
import com.orchestrix.auth_service.infrastructure.web.dto.AdminUserResponse;
import com.orchestrix.auth_service.infrastructure.web.dto.PaginatedResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import lombok.extern.slf4j.Slf4j;

@Service
@Slf4j
public class AdminUserServiceImpl implements AdminUserService {

    private final UserRepository userRepository;

    public AdminUserServiceImpl(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public PaginatedResponse<AdminUserResponse> getUsers(String role, String search, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<UserEntity> userPage;

        if (search != null && !search.trim().isEmpty()) {
            userPage = userRepository.findByRoleAndEmailContainingIgnoreCase(role, search.trim(), pageable);
        } else {
            userPage = userRepository.findByRole(role, pageable);
        }

        List<AdminUserResponse> content = userPage.getContent().stream()
                .map(user -> new AdminUserResponse(
                        user.getId(),
                        user.getEmail(),
                        user.getRole(),
                        user.getIsActive(),
                        user.getCreatedAt()
                ))
                .toList();

        return new PaginatedResponse<>(
                content,
                userPage.getNumber(),
                userPage.getSize(),
                userPage.getTotalElements(),
                userPage.getTotalPages()
        );
    }

    @Override
    @Transactional
    public void updateUserRole(UUID userId, String newRole) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found with ID: " + userId));
        
        log.info("[AUTH_SVC] Admin updating user {} role from {} to {}", userId, user.getRole(), newRole);
        user.setRole(newRole);
        userRepository.save(user);
    }

    @Override
    @Transactional
    public void updateUserStatus(UUID userId, boolean isActive) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found with ID: " + userId));
        
        log.info("[AUTH_SVC] Admin updating user {} status to isActive={}", userId, isActive);
        user.setIsActive(isActive);
        userRepository.save(user);
    }
}
