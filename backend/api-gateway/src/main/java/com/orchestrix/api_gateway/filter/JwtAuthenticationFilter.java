package com.orchestrix.api_gateway.filter;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import javax.crypto.SecretKey;
import java.util.List;

@Component
public class JwtAuthenticationFilter implements GlobalFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    private static final List<String> PUBLIC_GET_ENDPOINTS = List.of(
            "/api/products",
            "/api/inventory"
    );

    private static final List<String> PUBLIC_POST_ENDPOINTS = List.of(
            "/api/auth/login",
            "/api/auth/register",
            "/api/users/register"
    );

    private static final List<String> PUBLIC_ANY_ENDPOINTS = List.of(
            "/api/auth/validate",
            "/api/wallets",
            "/api/v1/chat" // <-- ADDED: Allows guests to hit the AI chat and stream endpoints
    );

    @Value("${application.security.jwt.secret-key}")
    private String secretKey;

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {

        String path = exchange.getRequest().getURI().getPath();
        HttpMethod method = exchange.getRequest().getMethod();

        // 1. ALLOW OPTIONS (CORS pre-flight)
        if (method == HttpMethod.OPTIONS) {
            return chain.filter(exchange);
        }

        // 2. ZERO TRUST: Strip out fake "X-User-Role" AND "X-User-Id" headers sent by hackers
        ServerWebExchange mutatedExchange = exchange.mutate()
                .request(r -> r.headers(headers -> {
                    headers.remove("X-User-Role");
                    headers.remove("X-User-Id");
                }))
                .build();

        // 3. Check if the endpoint is public
        boolean isPublicGetEndpoint = PUBLIC_GET_ENDPOINTS.stream()
                .anyMatch(publicPath -> path.startsWith(publicPath) && method == HttpMethod.GET);

        boolean isPublicPostEndpoint = PUBLIC_POST_ENDPOINTS.stream()
                .anyMatch(publicPath -> path.equals(publicPath) && method == HttpMethod.POST);

        boolean isPublicAnyEndpoint = PUBLIC_ANY_ENDPOINTS.stream()
                .anyMatch(publicPath -> path.startsWith(publicPath));

        boolean isPublicEndpoint = isPublicGetEndpoint || isPublicPostEndpoint || isPublicAnyEndpoint;

        // 4. Check if the user sent a JWT token
        String authHeader = mutatedExchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION);

        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);

            try {
                // 5. Cryptographically verify the token
                Claims claims = Jwts.parser()
                        .verifyWith(getSigningKey())
                        .build()
                        .parseSignedClaims(token)
                        .getPayload();

                // 6. Extract Role and Subject (User ID)
                String userId = claims.getSubject();
                String role = claims.get("role", String.class);
                if (role == null) {
                    role = "ROLE_CUSTOMER";
                }

                // 7. Inject the REAL, verified headers for downstream microservices
                String finalRole = role;
                mutatedExchange = mutatedExchange.mutate()
                        .request(r -> r.headers(headers -> {
                            headers.add("X-User-Role", finalRole);
                            if (userId != null) {
                                headers.add("X-User-Id", userId);
                            }
                        }))
                        .build();

                // 8. RBAC ENFORCEMENT ZONE
                if (path.startsWith("/api/auth/admin")) {
                    if (!"ROLE_ADMIN".equals(role)) {
                        log.warn("RBAC VIOLATION: User {} with role {} attempted to access restricted ADMIN endpoint: {}", userId, role, path);
                        mutatedExchange.getResponse().setStatusCode(HttpStatus.FORBIDDEN);
                        return mutatedExchange.getResponse().setComplete();
                    }
                }

                if (path.startsWith("/api/bpo")) {
                    boolean isCustomerEndpoint =
                            (path.equals("/api/bpo/tickets") && method == HttpMethod.POST)
                                    || path.startsWith("/api/bpo/tickets/me");

                    if (!isCustomerEndpoint) {
                        if (!"ROLE_BPO".equals(role) && !"ROLE_ADMIN".equals(role)) {
                            log.warn("RBAC VIOLATION: User {} with role {} attempted to access restricted BPO endpoint: {}", userId, role, path);
                            mutatedExchange.getResponse().setStatusCode(HttpStatus.FORBIDDEN);
                            return mutatedExchange.getResponse().setComplete();
                        }
                    }
                }

            } catch (io.jsonwebtoken.ExpiredJwtException e) {
                log.warn("JWT Verification failed - Token Expired: {}", e.getMessage());
                mutatedExchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
                return mutatedExchange.getResponse().setComplete();
            } catch (io.jsonwebtoken.security.SignatureException | io.jsonwebtoken.MalformedJwtException e) {
                log.warn("JWT Verification failed - Invalid Signature/Format: {}", e.getMessage());
                mutatedExchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
                return mutatedExchange.getResponse().setComplete();
            } catch (Exception e) {
                log.error("JWT Verification failed - Unhandled Error: {}", e.getMessage());
                mutatedExchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
                return mutatedExchange.getResponse().setComplete();
            }
        } else if (!isPublicEndpoint) {
            log.warn("Missing Authorization Header for protected endpoint: {} [Method: {}]", path, method);
            mutatedExchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
            return mutatedExchange.getResponse().setComplete();
        }

        // 9. Forward the safe, verified request downstream
        return chain.filter(mutatedExchange);
    }

    private SecretKey getSigningKey() {
        byte[] keyBytes = Decoders.BASE64.decode(secretKey);
        return Keys.hmacShaKeyFor(keyBytes);
    }
}