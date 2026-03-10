package com.orchestrix.api_gateway.config;

import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.cloud.gateway.route.builder.RouteLocatorBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsWebFilter;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration
public class GatewayConfig {

    @Bean
    public RouteLocator gatewayRoutes(RouteLocatorBuilder builder) {
        return builder.routes()
                // Public route - Auth Service
                .route("auth-service", r -> r.path("/api/auth/**")
                        .uri("http://localhost:9001"))

                // Discovery Service - Public/Admin Route
                .route("discovery-service", r -> r.path("/api/products/**")
                        .uri("http://localhost:9002"))

                // User Profile Service Route
                .route("user-service", r -> r.path("/api/users/**")
                        .uri("http://localhost:8083"))

                // Protected route example - Order Service
                .route("order-service", r -> r.path("/api/orders/**")
                        .uri("http://localhost:9002"))
                .build();
    }

    // NEW: Global CORS Configuration
    @Bean
    public CorsWebFilter corsWebFilter() {
        CorsConfiguration corsConfig = new CorsConfiguration();

        // Allow the Next.js frontend to connect
        corsConfig.setAllowedOrigins(List.of("http://localhost:3000"));

        // Allow the browser to send the Authorization header
        corsConfig.setAllowedHeaders(List.of("*"));

        // Allow all the HTTP methods Next.js needs
        corsConfig.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"));

        // Allow credentials (necessary if we ever use cookies, good practice)
        corsConfig.setAllowCredentials(true);

        // Expose custom headers to the browser
        corsConfig.setExposedHeaders(List.of("X-Total-Count"));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        // Apply this CORS policy to all routes (/**)
        source.registerCorsConfiguration("/**", corsConfig);

        return new CorsWebFilter(source);
    }
}