package com.orchestrix.auth_service.application;

import com.orchestrix.auth_service.infrastructure.web.dto.AdminUserResponse;
import com.orchestrix.auth_service.infrastructure.web.dto.PaginatedResponse;

import java.util.UUID;

public interface AdminUserService {
    PaginatedResponse<AdminUserResponse> getUsers(String role, String search, int page, int size);
    void updateUserRole(UUID userId, String newRole);
    void updateUserStatus(UUID userId, boolean isActive);
}
