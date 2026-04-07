package com.orchestrix.auth_service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orchestrix.auth_service.application.AdminUserService;
import com.orchestrix.auth_service.infrastructure.web.AdminUserController;
import com.orchestrix.auth_service.infrastructure.web.dto.AdminUserResponse;
import com.orchestrix.auth_service.infrastructure.web.dto.PaginatedResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("AdminUserController Unit Tests")
class AdminUserControllerTest {

    private MockMvc mockMvc;
    private ObjectMapper objectMapper;

    @Mock
    private AdminUserService adminUserService;

    @InjectMocks
    private AdminUserController adminUserController;

    private static final String ADMIN_USERS_URL = "/api/auth/admin/users";

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(adminUserController).build();
        objectMapper = new ObjectMapper();
    }

    @Test
    @DisplayName("✅ 200 — GET users returns paginated response")
    void shouldReturn200_whenGetUsers() throws Exception {
        AdminUserResponse user = new AdminUserResponse(
                UUID.randomUUID(), "user@test.com", "ROLE_CUSTOMER", true, LocalDateTime.now()
        );
        PaginatedResponse<AdminUserResponse> response = new PaginatedResponse<>(
                List.of(user), 0, 20, 1, 1
        );

        when(adminUserService.getUsers(eq("ROLE_CUSTOMER"), any(), eq(0), eq(20)))
                .thenReturn(response);

        mockMvc.perform(get(ADMIN_USERS_URL)
                        .param("role", "ROLE_CUSTOMER")
                        .param("page", "0")
                        .param("size", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.content[0].email").value("user@test.com"));
    }

    @Test
    @DisplayName("✅ 200 — GET users with search parameter")
    void shouldReturn200_whenGetUsersWithSearch() throws Exception {
        AdminUserResponse user = new AdminUserResponse(
                UUID.randomUUID(), "admin@test.com", "ROLE_ADMIN", true, LocalDateTime.now()
        );
        PaginatedResponse<AdminUserResponse> response = new PaginatedResponse<>(
                List.of(user), 0, 20, 1, 1
        );

        when(adminUserService.getUsers(eq("ROLE_ADMIN"), eq("admin"), eq(0), eq(20)))
                .thenReturn(response);

        mockMvc.perform(get(ADMIN_USERS_URL)
                        .param("role", "ROLE_ADMIN")
                        .param("search", "admin")
                        .param("page", "0")
                        .param("size", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].email").value("admin@test.com"));
    }

    @Test
    @DisplayName("✅ 200 — PATCH role returns OK")
    void shouldReturn200_whenUpdateUserRole() throws Exception {
        UUID userId = UUID.randomUUID();
        doNothing().when(adminUserService).updateUserRole(eq(userId), anyString());

        mockMvc.perform(patch(ADMIN_USERS_URL + "/{id}/role", userId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\": \"ROLE_ADMIN\"}"))
                .andExpect(status().isOk());

        verify(adminUserService).updateUserRole(eq(userId), eq("ROLE_ADMIN"));
    }

    @Test
    @DisplayName("✅ 200 — PATCH status returns OK")
    void shouldReturn200_whenUpdateUserStatus() throws Exception {
        UUID userId = UUID.randomUUID();
        doNothing().when(adminUserService).updateUserStatus(eq(userId), eq(false));

        mockMvc.perform(patch(ADMIN_USERS_URL + "/{id}/status", userId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"isActive\": false}"))
                .andExpect(status().isOk());

        verify(adminUserService).updateUserStatus(eq(userId), eq(false));
    }

    @Test
    @DisplayName("❌ 400 — PATCH role with invalid UUID format")
    void shouldReturn400_whenUpdateRoleWithInvalidUuid() throws Exception {
        mockMvc.perform(patch(ADMIN_USERS_URL + "/{id}/role", "not-a-uuid")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\": \"ROLE_ADMIN\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("❌ 400 — PATCH status with null isActive")
    void shouldReturn400_whenUpdateStatusWithNullIsActive() throws Exception {
        UUID userId = UUID.randomUUID();

        mockMvc.perform(patch(ADMIN_USERS_URL + "/{id}/status", userId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"isActive\": null}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("❌ 400 — PATCH status with invalid UUID format")
    void shouldReturn400_whenUpdateStatusWithInvalidUuid() throws Exception {
        mockMvc.perform(patch(ADMIN_USERS_URL + "/{id}/status", "12345")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"isActive\": true}"))
                .andExpect(status().isBadRequest());
    }
}
