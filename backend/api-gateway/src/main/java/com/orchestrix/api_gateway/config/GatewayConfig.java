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
                .route("auth-service", r -> r.path("/api/auth/**")
                        .uri("http://localhost:9001"))

                .route("discovery-service", r -> r.path("/api/products/**")
                        .uri("http://localhost:9002"))

                .route("user-service", r -> r.path("/api/users/**")
                        .uri("http://localhost:8083"))

                .route("cart-service", r -> r.path("/api/cart/**")
                        .uri("http://localhost:9003"))

                .route("order-service", r -> r.path("/api/orders/**")
                        .uri("http://localhost:9003"))
                        
                .route("payment-service", r -> r.path("/api/wallets/**")
                        .uri("http://localhost:9006"))

                .route("inventory-service", r -> r.path("/api/inventory/**")
                        .uri("http://localhost:9005"))
                .build();
    }

    @Bean
    public CorsWebFilter corsWebFilter() {
        CorsConfiguration corsConfig = new CorsConfiguration();

        corsConfig.setAllowedOrigins(List.of("http://localhost:3002"));
        corsConfig.setAllowedHeaders(List.of("*"));
        corsConfig.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"));
        corsConfig.setAllowCredentials(true);
        corsConfig.setExposedHeaders(List.of("X-Total-Count", "X-Cache", "Authorization"));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", corsConfig);

        return new CorsWebFilter(source);
    }
}