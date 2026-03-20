package com.orchestrix.api_gateway.filter;

import com.orchestrix.api_gateway.util.JwtUtil;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.security.SignatureException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.function.HandlerFilterFunction;
import org.springframework.web.servlet.function.HandlerFunction;
import org.springframework.web.servlet.function.ServerRequest;
import org.springframework.web.servlet.function.ServerResponse;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@Component
public class AuthenticationFilter implements HandlerFilterFunction<ServerResponse, ServerResponse> {

    private final JwtUtil jwtUtil;

    public AuthenticationFilter(JwtUtil jwtUtil) {
        this.jwtUtil = jwtUtil;
    }

    @Override
    public ServerResponse filter(ServerRequest request, HandlerFunction<ServerResponse> next) throws Exception {
        String authHeader = request.headers().firstHeader(HttpHeaders.AUTHORIZATION);

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return buildErrorResponse(HttpStatus.UNAUTHORIZED, "Unauthorized", "Missing or invalid Authorization header", request.uri().getPath());
        }

        String token = authHeader.substring(7);

        try {
            String userId = jwtUtil.extractUserId(token);
            String role = jwtUtil.extractAllClaims(token).get("role", String.class);

            ServerRequest modifiedRequest = ServerRequest.from(request)
                    .header("X-User-Id", userId)
                    .header("X-User-Role", role)
                    .build();

            return next.handle(modifiedRequest);

        } catch (ExpiredJwtException e) {
            return buildErrorResponse(HttpStatus.UNAUTHORIZED, "Unauthorized", "JWT token is expired", request.uri().getPath());
        } catch (SignatureException e) {
            return buildErrorResponse(HttpStatus.UNAUTHORIZED, "Unauthorized", "JWT signature is invalid", request.uri().getPath());
        } catch (MalformedJwtException e) {
            return buildErrorResponse(HttpStatus.UNAUTHORIZED, "Unauthorized", "JWT token is malformed", request.uri().getPath());
        } catch (Exception e) {
            return buildErrorResponse(HttpStatus.UNAUTHORIZED, "Unauthorized", "JWT token is invalid", request.uri().getPath());
        }
    }

    private ServerResponse buildErrorResponse(HttpStatus status, String error, String message, String path) {
        Map<String, Object> errorResponse = new LinkedHashMap<>();
        errorResponse.put("timestamp", Instant.now().toString());
        errorResponse.put("status", status.value());
        errorResponse.put("error", error);
        errorResponse.put("message", message);
        errorResponse.put("path", path);

        return ServerResponse.status(status).body(errorResponse);
    }
}