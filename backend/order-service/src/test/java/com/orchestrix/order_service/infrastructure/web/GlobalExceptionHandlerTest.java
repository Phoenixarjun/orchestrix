package com.orchestrix.order_service.infrastructure.web;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.NoSuchElementException;

import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class GlobalExceptionHandlerTest {

    @InjectMocks
    private GlobalExceptionHandler handler;

    @Nested
    @DisplayName("handleResponseStatusException")
    class HandleResponseStatusException {

        @Test
        @DisplayName("should return 401 with detail for UNAUTHORIZED status")
        void shouldHandleUnauthorized() {
            ResponseStatusException ex = new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Missing authentication");

            ProblemDetail result = handler.handleResponseStatusException(ex);

            assertEquals(HttpStatus.UNAUTHORIZED.value(), result.getStatus());
            assertEquals("Missing authentication", result.getDetail());
        }

        @Test
        @DisplayName("should return 400 with detail for BAD_REQUEST status")
        void shouldHandleBadRequest() {
            ResponseStatusException ex = new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid input");

            ProblemDetail result = handler.handleResponseStatusException(ex);

            assertEquals(HttpStatus.BAD_REQUEST.value(), result.getStatus());
            assertEquals("Invalid input", result.getDetail());
        }

        @Test
        @DisplayName("should return 404 with detail for NOT_FOUND status")
        void shouldHandleNotFound() {
            ResponseStatusException ex = new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Resource not found");

            ProblemDetail result = handler.handleResponseStatusException(ex);

            assertEquals(HttpStatus.NOT_FOUND.value(), result.getStatus());
            assertEquals("Resource not found", result.getDetail());
        }

        @Test
        @DisplayName("should set title to status code")
        void shouldSetTitleToStatusCode() {
            ResponseStatusException ex = new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Access denied");

            ProblemDetail result = handler.handleResponseStatusException(ex);

            assertEquals("403 FORBIDDEN", result.getTitle());
        }
    }

    @Nested
    @DisplayName("handleGeneralException")
    class HandleGeneralException {

        @Test
        @DisplayName("should return 500 for generic Exception")
        void shouldHandleGenericException() {
            Exception ex = new RuntimeException("Something went wrong");

            ProblemDetail result = handler.handleGeneralException(ex);

            assertEquals(HttpStatus.INTERNAL_SERVER_ERROR.value(), result.getStatus());
            assertEquals("Something went wrong", result.getDetail());
            assertEquals("Internal Server Error", result.getTitle());
        }

        @Test
        @DisplayName("should handle NoSuchElementException")
        void shouldHandleNoSuchElementException() {
            NoSuchElementException ex = new NoSuchElementException("Order not found");

            ProblemDetail result = handler.handleGeneralException(ex);

            assertEquals(HttpStatus.INTERNAL_SERVER_ERROR.value(), result.getStatus());
            assertEquals("Order not found", result.getDetail());
        }

        @Test
        @DisplayName("should handle null message exception")
        void shouldHandleNullMessageException() {
            Exception ex = new Exception();

            ProblemDetail result = handler.handleGeneralException(ex);

            assertEquals(HttpStatus.INTERNAL_SERVER_ERROR.value(), result.getStatus());
            assertNull(result.getDetail());
        }
    }
}