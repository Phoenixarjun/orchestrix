package com.orchestrix.auth_service;

import com.orchestrix.auth_service.application.JwtService;
import com.orchestrix.auth_service.infrastructure.repository.UserEntity;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("JwtService Unit Tests")
class JwtServiceTest {

    private JwtService jwtService;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService();
        // Inject configuration using ReflectionTestUtils for tests
        ReflectionTestUtils.setField(jwtService, "secretKey", "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970");
        ReflectionTestUtils.setField(jwtService, "jwtExpiration", 86400000L);
    }

    @Test
    @DisplayName("✅ generateToken — Should successfully output a JWT string")
    void generateToken_shouldOutputJwtString() {
        // ARRANGE
        UserEntity user = new UserEntity();
        user.setId(UUID.randomUUID());
        user.setEmail("user@test.com");
        user.setRole("ROLE_USER");

        // ACT
        String token = jwtService.generateToken(user);

        // ASSERT
        assertThat(token).isNotBlank();
        assertThat(token.split("\\.")).hasSize(3); // JWTs contain 3 base64 encoded parts delimited by a dot
    }
}
