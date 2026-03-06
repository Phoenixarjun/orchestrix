package com.orchestrix.api_gateway.config;

import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.cloud.gateway.route.builder.RouteLocatorBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class GatewayConfig {

    public GatewayConfig() {
    }

    @Bean
    public RouteLocator gatewayRoutes(RouteLocatorBuilder builder) {
        return builder.routes()
                // Public route - Auth Service
                .route("auth-service", r -> r.path("/api/auth/**")
                        .uri("http://localhost:9001"))
                
                // Discovery Service - Public Route
                .route("discovery-service", r -> r.path("/api/products/**")
                        .uri("http://localhost:9002"))
                
                // Protected route example - Order Service
                .route("order-service", r -> r.path("/api/orders/**")
                        .uri("http://localhost:9002"))
                .build();
    }
}