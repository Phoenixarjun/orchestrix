package com.orchestrix.auth_service.infrastructure.web.exception;

import com.orchestrix.auth_service.domain.exception.InvalidCredentialsException;
import com.orchestrix.auth_service.domain.exception.UserAlreadyExistsException;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("GlobalExceptionHandler Unit Tests")
class GlobalExceptionHandlerTest {

    @Mock
    private HttpServletRequest httpServletRequest;

    private GlobalExceptionHandler handler;

    @BeforeEach
    void setUp() {
        handler = new GlobalExceptionHandler();
        when(httpServletRequest.getRequestURI()).thenReturn("/api/auth/register");
    }

    @Test
    @DisplayName("✅ 400 — Handle validation exceptions")
    void shouldReturn400_whenValidationFails() {
        MethodArgumentNotValidException ex = mock(MethodArgumentNotValidException.class);
        BeanPropertyBindingResult bindingResult = new BeanPropertyBindingResult(new Object(), "objectName");
        bindingResult.addError(new FieldError("objectName", "email", "Email is required"));
        
        when(ex.getBindingResult()).thenReturn(bindingResult);

        var response = handler.handleValidationExceptions(ex, httpServletRequest);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(400, response.getBody().get("status"));
        assertEquals("Email is required", response.getBody().get("message"));
    }

    @Test
    @DisplayName("✅ 400 — Handle validation with no field errors")
    void shouldReturn400_whenValidationFailsWithNoSpecificErrors() {
        MethodArgumentNotValidException ex = mock(MethodArgumentNotValidException.class);
        BeanPropertyBindingResult bindingResult = new BeanPropertyBindingResult(new Object(), "objectName");
        
        when(ex.getBindingResult()).thenReturn(bindingResult);

        var response = handler.handleValidationExceptions(ex, httpServletRequest);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("Validation failed", response.getBody().get("message"));
    }

    @Test
    @DisplayName("✅ 409 — Handle user already exists")
    void shouldReturn409_whenUserAlreadyExists() {
        UserAlreadyExistsException ex = new UserAlreadyExistsException("User already exists with email: test@test.com");

        var response = handler.handleUserAlreadyExistsException(ex, httpServletRequest);

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(409, response.getBody().get("status"));
        assertEquals("User already exists with email: test@test.com", response.getBody().get("message"));
    }

    @Test
    @DisplayName("✅ 401 — Handle invalid credentials")
    void shouldReturn401_whenCredentialsAreInvalid() {
        InvalidCredentialsException ex = new InvalidCredentialsException("Invalid email or password");

        var response = handler.handleInvalidCredentialsException(ex, httpServletRequest);

        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(401, response.getBody().get("status"));
        assertEquals("Invalid email or password", response.getBody().get("message"));
    }

    @Test
    @DisplayName("✅ 500 — Handle generic exception")
    void shouldReturn500_whenUnhandledExceptionOccurs() {
        Exception ex = new RuntimeException("Something went wrong");

        var response = handler.handleGlobalException(ex, httpServletRequest);

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(500, response.getBody().get("status"));
        assertEquals("An unexpected error occurred", response.getBody().get("message"));
    }

    @Test
    @DisplayName("✅ Error response contains timestamp and path")
    void shouldIncludeTimestampAndPathInResponse() {
        UserAlreadyExistsException ex = new UserAlreadyExistsException("User already exists");

        var response = handler.handleUserAlreadyExistsException(ex, httpServletRequest);

        assertNotNull(response.getBody());
        assertNotNull(response.getBody().get("timestamp"));
        assertEquals("/api/auth/register", response.getBody().get("path"));
    }
}
