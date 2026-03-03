package com.orchestrix.auth_service.infrastructure.web.dto;

public record AuthResponse(
        String token,
        String type,
        String userId,
        String role
) {}