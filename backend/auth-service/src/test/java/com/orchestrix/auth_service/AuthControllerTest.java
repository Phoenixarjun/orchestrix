package com.orchestrix.auth_service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orchestrix.auth_service.application.AuthUseCase;
import com.orchestrix.auth_service.infrastructure.web.AuthController;
import com.orchestrix.auth_service.infrastructure.web.dto.AuthResponse;
import com.orchestrix.auth_service.infrastructure.web.dto.LoginRequest;
import com.orchestrix.auth_service.infrastructure.web.dto.RegisterRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("AuthController Unit Tests")
class AuthControllerTest {

    private MockMvc mockMvc;
    private ObjectMapper objectMapper;

    @Mock
    private AuthUseCase authUseCase;

    @InjectMocks
    private AuthController authController;

    private static final String REGISTER_URL = "/api/auth/register";
    private static final String LOGIN_URL = "/api/auth/login";

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(authController).build();
        objectMapper = new ObjectMapper();
    }

    @Nested
    @DisplayName("POST /api/auth/register")
    class RegisterTests {

        @Test
        @DisplayName("✅ 201 — Successful registration")
        void shouldReturn201_onSuccessfulRegister() throws Exception {
            RegisterRequest request = new RegisterRequest("user@test.com", "Password@123");
            AuthResponse response = new AuthResponse("jwt-token", "Bearer", UUID.randomUUID().toString(), "ROLE_CUSTOMER");

            when(authUseCase.registerUser(any(RegisterRequest.class))).thenReturn(response);

            mockMvc.perform(post(REGISTER_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(request)))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.token").value("jwt-token"));
        }

        @Test
        @DisplayName("❌ 400 — Empty body")
        void shouldReturn400_whenBodyIsEmpty() throws Exception {
            mockMvc.perform(post(REGISTER_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{}"))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("❌ 400 — Missing password")
        void shouldReturn400_whenPasswordMissing() throws Exception {
            String body = "{\"email\": \"user@test.com\"}";
            mockMvc.perform(post(REGISTER_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
        }
    }

    @Nested
    @DisplayName("POST /api/auth/login")
    class LoginTests {

        @Test
        @DisplayName("✅ 200 — Successful login")
        void shouldReturn200_onSuccessfulLogin() throws Exception {
            LoginRequest request = new LoginRequest("user@test.com", "Password@123");
            AuthResponse response = new AuthResponse("jwt-token", "Bearer", UUID.randomUUID().toString(), "ROLE_CUSTOMER");

            when(authUseCase.loginUser(any(LoginRequest.class))).thenReturn(response);

            mockMvc.perform(post(LOGIN_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(request)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.token").value("jwt-token"));
        }

        @Test
        @DisplayName("❌ 400 — Empty body")
        void shouldReturn400_whenBodyIsEmpty() throws Exception {
            mockMvc.perform(post(LOGIN_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{}"))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("❌ 400 — Missing email")
        void shouldReturn400_whenEmailMissing() throws Exception {
            String body = "{\"password\": \"Password@123\"}";
            mockMvc.perform(post(LOGIN_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
        }

        @Test
        @DisplayName("❌ 400 — Missing password")
        void shouldReturn400_whenPasswordMissing() throws Exception {
            String body = "{\"email\": \"user@test.com\"}";
            mockMvc.perform(post(LOGIN_URL)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
        }
    }
}
