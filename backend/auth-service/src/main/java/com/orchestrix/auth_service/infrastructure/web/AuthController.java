package com.orchestrix.auth_service.infrastructure.web;

import com.orchestrix.auth_service.application.AuthUseCase;
import com.orchestrix.auth_service.application.JwtService;
import com.orchestrix.auth_service.infrastructure.repository.UserRepository;
import com.orchestrix.auth_service.infrastructure.web.dto.AuthResponse;
import com.orchestrix.auth_service.infrastructure.web.dto.LoginRequest;
import com.orchestrix.auth_service.infrastructure.web.dto.RegisterRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthUseCase authUseCase;

//    public AuthController(AuthUseCase authUseCase) {
//        this.authUseCase = authUseCase;
//    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {

        // The controller does zero business logic. It just delegates to the UseCase.
        AuthResponse response = authUseCase.registerUser(request);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {

        AuthResponse response = authUseCase.loginUser(request);

        // We return 200 OK for login, not 201 Created
        return ResponseEntity.ok(response);
    }
}