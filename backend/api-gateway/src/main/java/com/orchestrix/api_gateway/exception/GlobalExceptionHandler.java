package com.orchestrix.api_gateway.exception;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.server.ServerWebExchange;

import java.net.ConnectException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@ControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler({ConnectException.class, ResourceAccessException.class})
    public ResponseEntity<Map<String, Object>> handleServiceUnavailable(Exception ex, ServerWebExchange exchange) {
        String path = exchange != null ? exchange.getRequest().getURI().getPath() : "unknown";
        return buildErrorResponse(HttpStatus.SERVICE_UNAVAILABLE, "Service Unavailable", "Downstream service is unreachable or offline", path);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleGenericException(Exception ex, ServerWebExchange exchange) {
        String path = exchange != null ? exchange.getRequest().getURI().getPath() : "unknown";

        if (ex.getCause() instanceof ConnectException || (ex.getMessage() != null && ex.getMessage().contains("Connection refused"))) {
            return handleServiceUnavailable(ex, exchange);
        }

        log.error("Unhandled Gateway Exception on path: {}", path, ex);
        return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, "Internal Server Error", "An unexpected gateway error occurred", path);
    }

    private ResponseEntity<Map<String, Object>> buildErrorResponse(HttpStatus status, String error, String message, String path) {
        Map<String, Object> errorResponse = new LinkedHashMap<>();
        errorResponse.put("timestamp", Instant.now().toString());
        errorResponse.put("status", status.value());
        errorResponse.put("error", error);
        errorResponse.put("message", message);
        errorResponse.put("path", path);

        return ResponseEntity.status(status).body(errorResponse);
    }
}
