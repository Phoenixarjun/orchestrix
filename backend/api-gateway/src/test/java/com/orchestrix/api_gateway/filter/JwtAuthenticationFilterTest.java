package com.orchestrix.api_gateway.filter;

import com.orchestrix.api_gateway.util.JwtUtil;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import javax.crypto.SecretKey;
import java.security.SecureRandom;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class JwtAuthenticationFilterTest {

    private JwtAuthenticationFilter filter;
    private GatewayFilterChain chain;
    private String base64Secret;
    private JwtUtil jwtUtil;

    @BeforeEach
    void setUp() {
        // 1. Generate a valid 256-bit secure key
        byte[] keyBytes = new byte[32];
        new SecureRandom().nextBytes(keyBytes);
        base64Secret = Base64.getEncoder().encodeToString(keyBytes);

        // 2. Initialize JwtUtil with the secret
        jwtUtil = new JwtUtil(base64Secret);

        // 3. Initialize Filter with the real utility
        filter = new JwtAuthenticationFilter(jwtUtil);
        
        chain = mock(GatewayFilterChain.class);
        when(chain.filter(any(ServerWebExchange.class))).thenReturn(Mono.empty());
    }

    private String generateToken(String sub, String role) {
        byte[] keyBytes = Base64.getDecoder().decode(base64Secret);
        SecretKey key = Keys.hmacShaKeyFor(keyBytes);

        return jwtsBuilder()
                .subject(sub)
                .claim("role", role)
                .signWith(key)
                .compact();
    }

    private io.jsonwebtoken.JwtBuilder jwtsBuilder() {
        return Jwts.builder();
    }

    @Test
    void filter_ValidToken_InjectsHeadersAndProceeds() {
        String token = generateToken("user-123456", "ROLE_ADMIN");

        MockServerHttpRequest request = MockServerHttpRequest
                .get("/api/orders/123")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        filter.filter(exchange, chain).block();

        // Capture mutated exchange passed down the chain
        ArgumentCaptor<ServerWebExchange> captor = ArgumentCaptor.forClass(ServerWebExchange.class);
        verify(chain, times(1)).filter(captor.capture());

        ServerWebExchange mutatedExchange = captor.getValue();
        assertEquals("ROLE_ADMIN", mutatedExchange.getRequest().getHeaders().getFirst("X-User-Role"));
        assertEquals("user-123456", mutatedExchange.getRequest().getHeaders().getFirst("X-User-Id"));
    }

    @Test
    void filter_InvalidToken_Returns401Unauthorized() {
        MockServerHttpRequest request = MockServerHttpRequest
                .get("/api/orders/123")
                .header(HttpHeaders.AUTHORIZATION, "Bearer invalid-junk-token")
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        filter.filter(exchange, chain).block();

        // Should return 401 directly without calling downstream chain
        verify(chain, never()).filter(any(ServerWebExchange.class));
        assertEquals(HttpStatus.UNAUTHORIZED, exchange.getResponse().getStatusCode());
    }

    @Test
    void filter_MissingTokenProtectedEndpoint_Returns401Unauthorized() {
        MockServerHttpRequest request = MockServerHttpRequest
                .get("/api/orders/123") // Protected (Not Products/Inventory)
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        filter.filter(exchange, chain).block();

        verify(chain, never()).filter(any(ServerWebExchange.class));
        assertEquals(HttpStatus.UNAUTHORIZED, exchange.getResponse().getStatusCode());
    }

    @Test
    void filter_PublicEndpoint_ProceedsWithoutToken() {
        MockServerHttpRequest request = MockServerHttpRequest
                .get("/api/products") // Public GET
                .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        filter.filter(exchange, chain).block();

        verify(chain, times(1)).filter(any(ServerWebExchange.class));
    }
}
