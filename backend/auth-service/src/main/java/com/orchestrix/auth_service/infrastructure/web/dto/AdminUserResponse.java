package com.orchestrix.auth_service.infrastructure.web.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record AdminUserResponse(
        UUID id,
        String email,
        String role,
        Boolean isActive,
        LocalDateTime createdAt
) {}
