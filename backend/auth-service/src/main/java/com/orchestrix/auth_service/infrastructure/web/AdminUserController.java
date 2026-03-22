package com.orchestrix.auth_service.infrastructure.web;

import com.orchestrix.auth_service.application.AdminUserService;
import com.orchestrix.auth_service.infrastructure.web.dto.AdminUserResponse;
import com.orchestrix.auth_service.infrastructure.web.dto.PaginatedResponse;
import com.orchestrix.auth_service.infrastructure.web.dto.UpdateRoleRequest;
import com.orchestrix.auth_service.infrastructure.web.dto.UpdateStatusRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/auth/admin/users")
public class AdminUserController {

    private final AdminUserService adminUserService;

    public AdminUserController(AdminUserService adminUserService) {
        this.adminUserService = adminUserService;
    }

    @GetMapping
    public ResponseEntity<PaginatedResponse<AdminUserResponse>> getUsers(
            @RequestParam String role,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(adminUserService.getUsers(role, search, page, size));
    }

    @PatchMapping("/{id}/role")
    public ResponseEntity<Void> updateUserRole(
            @PathVariable UUID id,
            @RequestBody UpdateRoleRequest request
    ) {
        adminUserService.updateUserRole(id, request.role());
        return ResponseEntity.ok().build();
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<Void> updateUserStatus(
            @PathVariable UUID id,
            @RequestBody UpdateStatusRequest request
    ) {
        // Handle null boolean correctly if client sends it, though it shouldn't.
        if (request.isActive() == null) {
            return ResponseEntity.badRequest().build();
        }
        adminUserService.updateUserStatus(id, request.isActive());
        return ResponseEntity.ok().build();
    }
}
