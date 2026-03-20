package com.orchestrix.auth_service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orchestrix.auth_service.application.AuthUseCase;
import com.orchestrix.auth_service.infrastructure.web.AuthController;
import com.orchestrix.auth_service.infrastructure.web.dto.RegisterRequest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultHandlers.print;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Web Layer Slice Test for {@link AuthController}.
 *
 * Strategy: @WebMvcTest loads ONLY the web layer (controller + security config).
 * The service layer is replaced with a Mockito mock — we test ONLY:
 *  1. That @Valid rejects bad requests (400 Bad Request)
 *  2. JSON serialization of the GlobalExceptionHandler error envelope
 *
 * NOTE: In Spring Boot 4, @WebMvcTest moved to the package
 * org.springframework.boot.webmvc.test.autoconfigure (was .test.autoconfigure.web.servlet in SB3).
 */
@WebMvcTest(AuthController.class)
@DisplayName("AuthController Web Layer Tests")
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    private static final ObjectMapper objectMapper = new ObjectMapper();

    @MockitoBean
    private AuthUseCase authUseCase;

    // ── Constants ──────────────────────────────────────────────────────────────

    private static final String REGISTER_URL = "/api/auth/register";
    private static final String LOGIN_URL    = "/api/auth/login";

    private String json(Object obj) throws Exception {
        return objectMapper.writeValueAsString(obj);
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // REGISTRATION — Jakarta @Valid Constraint Checks
    // ═══════════════════════════════════════════════════════════════════════════

    @Nested
    @DisplayName("POST /api/auth/register — Input Validation")
    class RegisterValidationTests {

        @Test
        @WithMockUser
        @DisplayName("❌ 400 — Reject password with NO uppercase letter")
        void shouldReturn400_whenPasswordHasNoUppercase() throws Exception {
            mockMvc.perform(post(REGISTER_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json(new RegisterRequest("user@test.com", "nouppercase@1"))))
                    .andDo(print())
                    .andExpect(status().isBadRequest());
        }

        @Test
        @WithMockUser
        @DisplayName("❌ 400 — Reject password shorter than 8 characters")
        void shouldReturn400_whenPasswordIsTooShort() throws Exception {
            mockMvc.perform(post(REGISTER_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json(new RegisterRequest("user@test.com", "Sh0rt!"))))
                    .andDo(print())
                    .andExpect(status().isBadRequest());
        }

        @Test
        @WithMockUser
        @DisplayName("❌ 400 — Reject password with NO special character")
        void shouldReturn400_whenPasswordHasNoSpecialCharacter() throws Exception {
            mockMvc.perform(post(REGISTER_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json(new RegisterRequest("user@test.com", "NoSpecial123"))))
                    .andDo(print())
                    .andExpect(status().isBadRequest());
        }

        @Test
        @WithMockUser
        @DisplayName("❌ 400 — Reject malformed email address")
        void shouldReturn400_whenEmailIsInvalid() throws Exception {
            mockMvc.perform(post(REGISTER_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json(new RegisterRequest("not-an-email", "ValidPass@1"))))
                    .andDo(print())
                    .andExpect(status().isBadRequest());
        }

        @Test
        @WithMockUser
        @DisplayName("❌ 400 — Reject completely empty JSON body")
        void shouldReturn400_whenBodyIsEmpty() throws Exception {
            mockMvc.perform(post(REGISTER_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{}"))
                    .andDo(print())
                    .andExpect(status().isBadRequest());
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // LOGIN — Jakarta @Valid Constraint Checks
    // ═══════════════════════════════════════════════════════════════════════════

    @Nested
    @DisplayName("POST /api/auth/login — Input Validation")
    class LoginValidationTests {

        @Test
        @WithMockUser
        @DisplayName("❌ 400 — Reject blank email on login")
        void shouldReturn400_whenEmailIsBlank() throws Exception {
            String body = """
                    {
                        "email": "",
                        "password": "SomePassword@1"
                    }
                    """;

            mockMvc.perform(post(LOGIN_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andDo(print())
                    .andExpect(status().isBadRequest());
        }

        @Test
        @WithMockUser
        @DisplayName("❌ 400 — Reject blank password on login")
        void shouldReturn400_whenPasswordIsBlank() throws Exception {
            String body = """
                    {
                        "email": "user@test.com",
                        "password": ""
                    }
                    """;

            mockMvc.perform(post(LOGIN_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andDo(print())
                    .andExpect(status().isBadRequest());
        }

        @Test
        @WithMockUser
        @DisplayName("❌ 400 — Reject missing fields entirely")
        void shouldReturn400_whenBodyIsEmpty() throws Exception {
            mockMvc.perform(post(LOGIN_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{}"))
                    .andDo(print())
                    .andExpect(status().isBadRequest());
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // HAPPY PATHS — 200 OK / 201 Created
    // ═══════════════════════════════════════════════════════════════════════════

    @Nested
    @DisplayName("Happy Paths")
    class HappyPathTests {

        @Test
        @WithMockUser
        @DisplayName("✅ 201 — Successful Registration")
        void shouldReturn201_onSuccessfulRegister() throws Exception {
            RegisterRequest req = new RegisterRequest("user@test.com", "Password@123");
            com.orchestrix.auth_service.infrastructure.web.dto.AuthResponse resp = new com.orchestrix.auth_service.infrastructure.web.dto.AuthResponse(
                    "dummy-jwt-token", "Bearer", "user-id-123", "ROLE_USER"
            );

            org.mockito.Mockito.when(authUseCase.registerUser(org.mockito.ArgumentMatchers.any(RegisterRequest.class))).thenReturn(resp);

            mockMvc.perform(post(REGISTER_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json(req)))
                    .andDo(print())
                    .andExpect(status().isCreated())
                    .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.token").value("dummy-jwt-token"));
        }

        @Test
        @WithMockUser
        @DisplayName("✅ 200 — Successful Login")
        void shouldReturn200_onSuccessfulLogin() throws Exception {
            com.orchestrix.auth_service.infrastructure.web.dto.LoginRequest req = new com.orchestrix.auth_service.infrastructure.web.dto.LoginRequest("user@test.com", "Password@123");
            com.orchestrix.auth_service.infrastructure.web.dto.AuthResponse resp = new com.orchestrix.auth_service.infrastructure.web.dto.AuthResponse(
                    "dummy-jwt-token", "Bearer", "user-id-123", "ROLE_USER"
            );

            org.mockito.Mockito.when(authUseCase.loginUser(org.mockito.ArgumentMatchers.any(com.orchestrix.auth_service.infrastructure.web.dto.LoginRequest.class))).thenReturn(resp);

            mockMvc.perform(post(LOGIN_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(json(req)))
                    .andDo(print())
                    .andExpect(status().isOk())
                    .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.token").value("dummy-jwt-token"));
        }
    }
}
