package com.orchestrix.api_gateway.filter;

import com.orchestrix.api_gateway.util.JwtUtil;
import io.jsonwebtoken.Claims;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;

@Component
public class JwtAuthenticationFilter implements GlobalFilter, Ordered {

    @Override
    public int getOrder() {
        return 0;
    }

    private static final Logger log = LoggerFactory.getLogger(JwtAuthenticationFilter.class);
    private final JwtUtil jwtUtil;

    // Inject JwtUtil so we don't duplicate decoding logic
    public JwtAuthenticationFilter(JwtUtil jwtUtil) {
        this.jwtUtil = jwtUtil;
    }

    private static final List<String> PUBLIC_GET_ENDPOINTS = List.of(
            "/api/products",
            "/api/inventory",
            "/ws-support/info" // SockJS connection negotiation MUST be public
    );

    private static final List<String> PUBLIC_POST_ENDPOINTS = List.of(
            "/api/auth/login",
            "/api/auth/register",
            "/api/users/register"
    );

    private static final List<String> PUBLIC_ANY_ENDPOINTS = List.of(
            "/api/auth/validate",
            "/api/wallets",
            "/api/v1/chat"
    );

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String path = exchange.getRequest().getURI().getPath();
        HttpMethod method = exchange.getRequest().getMethod();

        // 1. ALLOW OPTIONS (CORS pre-flight)
        if (method == HttpMethod.OPTIONS) {
            return chain.filter(exchange);
        }

        // 2. ZERO TRUST: Strip out fake headers sent by external hackers
        ServerWebExchange mutatedExchange = exchange.mutate()
                .request(r -> r.headers(headers -> {
                    headers.remove("X-User-Role");
                    headers.remove("X-User-Id");
                }))
                .build();

        // 3. Determine if endpoint is strictly public
        boolean isPublicGet = PUBLIC_GET_ENDPOINTS.stream().anyMatch(p -> path.startsWith(p) && method == HttpMethod.GET);
        boolean isPublicPost = PUBLIC_POST_ENDPOINTS.stream().anyMatch(p -> path.equals(p) && method == HttpMethod.POST);
        boolean isPublicAny = PUBLIC_ANY_ENDPOINTS.stream().anyMatch(path::startsWith);
        boolean isPublicEndpoint = isPublicGet || isPublicPost || isPublicAny;

        // 4. Extract Token
        String authHeader = mutatedExchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        String token = null;
        
        // SockJS/WebSockets sometimes send the token as a query parameter (e.g., ?token=...)
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            token = authHeader.substring(7);
        } else if (path.startsWith("/ws-support")) {
            token = mutatedExchange.getRequest().getQueryParams().getFirst("token");
        }

        // 5. If no token and not public, block immediately
        if (token == null && !isPublicEndpoint) {
            log.warn("Missing Authorization token for protected endpoint: {} [{}]", path, method);
            mutatedExchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
            return mutatedExchange.getResponse().setComplete();
        }

        // 6. If token exists, verify it and enforce RBAC
        if (token != null) {
            try {
                Claims claims = jwtUtil.extractAllClaims(token);
                String userId = claims.getSubject();
                String role = claims.get("role", String.class);
                if (role == null) role = "ROLE_CUSTOMER";

                // Inject verified headers for downstream microservices
                String finalRole = role;
                mutatedExchange = mutatedExchange.mutate()
                        .request(r -> r.headers(headers -> {
                            headers.add("X-User-Role", finalRole);
                            if (userId != null) headers.add("X-User-Id", userId);
                        }))
                        .build();

                // --- RBAC ENFORCEMENT ZONE ---
                
                // Rule A: Admins can do absolutely anything.
                if ("ROLE_ADMIN".equals(role)) {
                    return chain.filter(mutatedExchange);
                }

                // Rule B: Admin endpoints strict lockdown
                if (path.startsWith("/api/auth/admin")) {
                    log.warn("RBAC: User {} ({}) attempted to access ADMIN endpoint: {}", userId, role, path);
                    mutatedExchange.getResponse().setStatusCode(HttpStatus.FORBIDDEN);
                    return mutatedExchange.getResponse().setComplete();
                }

                if (path.startsWith("/api/bpo")) {
                    boolean isAgentOnlyPath = path.startsWith("/api/bpo/tickets/queue")
                            || path.startsWith("/api/bpo/tickets/claim")
                            || path.startsWith("/api/bpo/tickets/history")
                            || path.endsWith("/resolve");
                    boolean isCustomerAllowed = !isAgentOnlyPath && (
                            (path.equals("/api/bpo/tickets") && method == HttpMethod.POST)
                                    || path.startsWith("/api/bpo/tickets/me")
                                    || (path.startsWith("/api/bpo/tickets/") && method == HttpMethod.GET)
                    );

                    if (!isCustomerAllowed && !"ROLE_BPO".equals(role)) {
                        log.warn("RBAC: User {} ({}) attempted to access BPO endpoint: {}", userId, role, path);
                        mutatedExchange.getResponse().setStatusCode(HttpStatus.FORBIDDEN);
                        return mutatedExchange.getResponse().setComplete();
                    }
                }

            } catch (Exception e) {
                log.error("JWT Verification failed: {}", e.getMessage());
                // If it's a public endpoint, we just ignore the bad token and let them in as a guest
                if (!isPublicEndpoint) {
                    mutatedExchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
                    return mutatedExchange.getResponse().setComplete();
                }
            }
        }

        // 7. Forward the request
        return chain.filter(mutatedExchange);
    }
}