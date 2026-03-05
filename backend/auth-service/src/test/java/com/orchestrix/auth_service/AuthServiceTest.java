package com.orchestrix.auth_service;

import com.orchestrix.auth_service.application.AuthService;
import com.orchestrix.auth_service.application.JwtService;
import com.orchestrix.auth_service.domain.exception.InvalidCredentialsException;
import com.orchestrix.auth_service.domain.exception.UserAlreadyExistsException;
import com.orchestrix.auth_service.infrastructure.repository.UserEntity;
import com.orchestrix.auth_service.infrastructure.repository.UserRepository;
import com.orchestrix.auth_service.infrastructure.web.dto.AuthResponse;
import com.orchestrix.auth_service.infrastructure.web.dto.LoginRequest;
import com.orchestrix.auth_service.infrastructure.web.dto.RegisterRequest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.*;

/**
 * Unit Tests for {@link AuthService}.
 *
 * Strategy: Pure unit test — NO Spring context loaded.
 * All collaborators (UserRepository, PasswordEncoder, JwtService) are Mockito mocks.
 * This guarantees sub-millisecond test execution and perfect isolation.
 */
@ExtendWith(MockitoExtension.class)
@DisplayName("AuthService Unit Tests")
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    // JwtService is a concrete @Service but we mock it here — Mockito can mock any class
    @Mock
    private JwtService jwtService;

    // @InjectMocks creates an AuthService and injects the three mocks above
    @InjectMocks
    private AuthService authService;

    // ── Test Data ──────────────────────────────────────────────────────────────

    private static final String TEST_EMAIL    = "batman@orchestrix.io";
    private static final String TEST_PASSWORD = "BruceWayne@123";
    private static final String TEST_HASH     = "$2a$10$hashedPasswordValue";
    private static final String TEST_TOKEN    = "eyJhbGciOiJIUzM4NCJ9.test.token";

    private UserEntity buildUserEntity() {
        UserEntity user = new UserEntity();
        user.setId(UUID.randomUUID());
        user.setEmail(TEST_EMAIL);
        user.setPasswordHash(TEST_HASH);
        user.setRole("ROLE_CUSTOMER");
        return user;
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // REGISTRATION
    // ═══════════════════════════════════════════════════════════════════════════

    @Nested
    @DisplayName("registerUser()")
    class RegisterUserTests {

        @Test
        @DisplayName("✅ Should register a new user and return a valid JWT AuthResponse")
        void shouldRegisterNewUser_andReturnAuthResponse() {
            // ARRANGE
            RegisterRequest request  = new RegisterRequest(TEST_EMAIL, TEST_PASSWORD);
            UserEntity savedUser     = buildUserEntity();

            given(userRepository.existsByEmail(TEST_EMAIL)).willReturn(false);
            given(passwordEncoder.encode(TEST_PASSWORD)).willReturn(TEST_HASH);
            given(userRepository.save(any(UserEntity.class))).willReturn(savedUser);
            given(jwtService.generateToken(any(UserEntity.class))).willReturn(TEST_TOKEN);

            // ACT
            AuthResponse response = authService.registerUser(request);

            // ASSERT
            assertThat(response).isNotNull();
            assertThat(response.token()).isEqualTo(TEST_TOKEN);
            assertThat(response.type()).isEqualTo("Bearer");
            assertThat(response.userId()).isEqualTo(savedUser.getId().toString());
            assertThat(response.role()).isEqualTo("ROLE_CUSTOMER");

            // Verify the password was hashed — NEVER stored plain text
            verify(passwordEncoder, times(1)).encode(TEST_PASSWORD);
            verify(userRepository, times(1)).save(any(UserEntity.class));
        }

        @Test
        @DisplayName("❌ Should throw UserAlreadyExistsException when email is already registered")
        void shouldThrowUserAlreadyExistsException_whenEmailIsDuplicate() {
            // ARRANGE
            RegisterRequest request = new RegisterRequest(TEST_EMAIL, TEST_PASSWORD);
            given(userRepository.existsByEmail(TEST_EMAIL)).willReturn(true);

            // ACT + ASSERT
            assertThatThrownBy(() -> authService.registerUser(request))
                    .isInstanceOf(UserAlreadyExistsException.class)
                    .hasMessageContaining(TEST_EMAIL);

            // Verify we short-circuit: no password hashing or DB save attempted
            verify(passwordEncoder, never()).encode(anyString());
            verify(userRepository, never()).save(any(UserEntity.class));
        }
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // LOGIN
    // ═══════════════════════════════════════════════════════════════════════════

    @Nested
    @DisplayName("loginUser()")
    class LoginUserTests {

        @Test
        @DisplayName("✅ Should authenticate a user with correct credentials and return a JWT")
        void shouldLoginUser_andReturnAuthResponse() {
            // ARRANGE
            LoginRequest request    = new LoginRequest(TEST_EMAIL, TEST_PASSWORD);
            UserEntity existingUser = buildUserEntity();

            given(userRepository.findByEmail(TEST_EMAIL)).willReturn(Optional.of(existingUser));
            given(passwordEncoder.matches(TEST_PASSWORD, TEST_HASH)).willReturn(true);
            given(jwtService.generateToken(any(UserEntity.class))).willReturn(TEST_TOKEN);

            // ACT
            AuthResponse response = authService.loginUser(request);

            // ASSERT
            assertThat(response).isNotNull();
            assertThat(response.token()).isEqualTo(TEST_TOKEN);
            assertThat(response.userId()).isEqualTo(existingUser.getId().toString());
        }

        @Test
        @DisplayName("❌ Should throw InvalidCredentialsException when email is not found")
        void shouldThrowInvalidCredentialsException_whenEmailNotFound() {
            // ARRANGE — non-existent user
            LoginRequest request = new LoginRequest("ghost@orchestrix.io", TEST_PASSWORD);
            given(userRepository.findByEmail("ghost@orchestrix.io")).willReturn(Optional.empty());

            // ACT + ASSERT
            // SECURITY: same message as wrong password to prevent user enumeration
            assertThatThrownBy(() -> authService.loginUser(request))
                    .isInstanceOf(InvalidCredentialsException.class)
                    .hasMessage("Invalid email or password");

            // No password check should happen if the user doesn't exist
            verify(passwordEncoder, never()).matches(anyString(), anyString());
        }

        @Test
        @DisplayName("❌ Should throw InvalidCredentialsException when password is incorrect")
        void shouldThrowInvalidCredentialsException_whenPasswordIsWrong() {
            // ARRANGE
            LoginRequest request    = new LoginRequest(TEST_EMAIL, "WrongPassword@99");
            UserEntity existingUser = buildUserEntity();

            given(userRepository.findByEmail(TEST_EMAIL)).willReturn(Optional.of(existingUser));
            given(passwordEncoder.matches("WrongPassword@99", TEST_HASH)).willReturn(false);

            // ACT + ASSERT — same generic message (anti-enumeration)
            assertThatThrownBy(() -> authService.loginUser(request))
                    .isInstanceOf(InvalidCredentialsException.class)
                    .hasMessage("Invalid email or password");

            // No JWT should be generated on failed authentication
            verify(jwtService, never()).generateToken(any(UserEntity.class));
        }
    }
}
