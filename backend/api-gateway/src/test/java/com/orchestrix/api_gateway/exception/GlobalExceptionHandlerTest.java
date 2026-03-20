package com.orchestrix.api_gateway.exception;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.web.server.ServerWebExchange;

import java.net.ConnectException;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void handleGenericException_Returns500WithStructuredJson() {
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/any-path").build();
        ServerWebExchange exchange = MockServerWebExchange.from(request);

        Exception ex = new Exception("Something went wrong");

        ResponseEntity<Map<String, Object>> response = handler.handleGenericException(ex, exchange);

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        
        Map<String, Object> body = response.getBody();
        assertNotNull(body);
        assertEquals(500, body.get("status"));
        assertEquals("Internal Server Error", body.get("error"));
        assertEquals("An unexpected gateway error occurred", body.get("message"));
        assertEquals("/api/any-path", body.get("path"));
        assertNotNull(body.get("timestamp"));
    }

    @Test
    void handleConnectionException_Returns503Gateway() {
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/unreachable").build();
        ServerWebExchange exchange = MockServerWebExchange.from(request);

        ConnectException ex = new ConnectException("Connection refused");

        ResponseEntity<Map<String, Object>> response = handler.handleGenericException(ex, exchange);

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, response.getStatusCode());
        
        Map<String, Object> body = response.getBody();
        assertNotNull(body);
        assertEquals(503, body.get("status"));
        assertEquals("Service Unavailable", body.get("error"));
        assertTrue(body.get("message").toString().contains("unreachable"));
    }
}
