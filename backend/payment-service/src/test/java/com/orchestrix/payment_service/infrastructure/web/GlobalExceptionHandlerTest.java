package com.orchestrix.payment_service.infrastructure.web;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("GlobalExceptionHandler Tests")
class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    @DisplayName("should handle ResponseStatusException with correct status")
    void shouldHandleResponseStatusException() {
        HttpStatus status = HttpStatus.NOT_FOUND;
        String reason = "Resource not found";
        org.springframework.web.server.ResponseStatusException ex = 
                new org.springframework.web.server.ResponseStatusException(status, reason);

        ProblemDetail result = handler.handleResponseStatusException(ex);

        assertThat(result.getStatus()).isEqualTo(status.value());
        assertThat(result.getDetail()).isEqualTo(reason);
        assertThat(result.getTitle()).isEqualTo(status.toString());
    }

    @Test
    @DisplayName("should handle IllegalArgumentException with BAD_REQUEST")
    void shouldHandleIllegalArgumentException() {
        String message = "Invalid input provided";
        IllegalArgumentException ex = new IllegalArgumentException(message);

        ProblemDetail result = handler.handleIllegalArgumentException(ex);

        assertThat(result.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST.value());
        assertThat(result.getDetail()).isEqualTo(message);
        assertThat(result.getTitle()).isEqualTo("Bad Request");
    }

    @Test
    @DisplayName("should handle generic Exception with INTERNAL_SERVER_ERROR")
    void shouldHandleGenericException() {
        Exception ex = new RuntimeException("Something went wrong");

        ProblemDetail result = handler.handleGeneralException(ex);

        assertThat(result.getStatus()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR.value());
        assertThat(result.getDetail()).isEqualTo("An unexpected error occurred");
        assertThat(result.getTitle()).isEqualTo("Internal Server Error");
    }

    @Test
    @DisplayName("should handle ResponseStatusException with FORBIDDEN status")
    void shouldHandleForbiddenException() {
        HttpStatus status = HttpStatus.FORBIDDEN;
        String reason = "Access denied";
        org.springframework.web.server.ResponseStatusException ex = 
                new org.springframework.web.server.ResponseStatusException(status, reason);

        ProblemDetail result = handler.handleResponseStatusException(ex);

        assertThat(result.getStatus()).isEqualTo(status.value());
        assertThat(result.getDetail()).isEqualTo(reason);
    }

    @Test
    @DisplayName("should handle ResponseStatusException with BAD_REQUEST status")
    void shouldHandleBadRequestException() {
        HttpStatus status = HttpStatus.BAD_REQUEST;
        String reason = "Invalid request";
        org.springframework.web.server.ResponseStatusException ex = 
                new org.springframework.web.server.ResponseStatusException(status, reason);

        ProblemDetail result = handler.handleResponseStatusException(ex);

        assertThat(result.getStatus()).isEqualTo(status.value());
        assertThat(result.getDetail()).isEqualTo(reason);
    }
}
