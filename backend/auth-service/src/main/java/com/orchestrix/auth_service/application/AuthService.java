package com.orchestrix.auth_service.application;

import com.orchestrix.auth_service.domain.exception.InvalidCredentialsException;
import com.orchestrix.auth_service.domain.exception.UserAlreadyExistsException;
import com.orchestrix.auth_service.infrastructure.repository.UserEntity;
import com.orchestrix.auth_service.infrastructure.repository.UserRepository;
import com.orchestrix.auth_service.infrastructure.web.dto.AuthResponse;
import com.orchestrix.auth_service.infrastructure.web.dto.LoginRequest;
import com.orchestrix.auth_service.infrastructure.web.dto.RegisterRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService implements AuthUseCase {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    // Add this manual constructor! IntelliJ cannot argue with standard Java.
//    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
//        this.userRepository = userRepository;
//        this.passwordEncoder = passwordEncoder;
//        this.jwtService = jwtService;
//    }

    @Override
    @Transactional // Ensures database integrity
    public AuthResponse registerUser(RegisterRequest request) {
        // 1. Check if user already exists
        if (userRepository.existsByEmail(request.email())) {
            throw new UserAlreadyExistsException("User already exists with email: " + request.email());
        }

        // 2. Create new Entity and hash the password
        UserEntity user = new UserEntity();
        user.setEmail(request.email());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole("ROLE_CUSTOMER"); // Default role

        // 3. Save to Postgres
        UserEntity savedUser = userRepository.save(user);

        // 4. Generate REAL token and return response
        String jwtToken = jwtService.generateToken(savedUser);

        return new AuthResponse(
                jwtToken,
                "Bearer",
                savedUser.getId().toString(),
                savedUser.getRole()
        );
    }

    @Override
    public AuthResponse loginUser(LoginRequest request) {
        // 1. Find the user in the database
        UserEntity user = userRepository.findByEmail(request.email())
                .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));

        // 2. Verify the password using BCrypt
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new InvalidCredentialsException("Invalid email or password");
        }

        // 3. If password matches, generate a fresh JWT!
        String jwtToken = jwtService.generateToken(user);

        return new AuthResponse(
                jwtToken,
                "Bearer",
                user.getId().toString(),
                user.getRole()
        );
    }
}