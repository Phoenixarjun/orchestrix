package com.orchestrix.api_gateway.config;

import org.springframework.beans.factory.annotation.Value;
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

    @Value("${services.auth.url}")
    private String authServiceUrl;

    @Value("${services.catalog.url}")
    private String catalogServiceUrl;

    @Value("${services.user.url}")
    private String userServiceUrl;

    @Value("${services.order.url}")
    private String orderServiceUrl;

    @Value("${services.payment.url}")
    private String paymentServiceUrl;

    @Value("${services.inventory.url}")
    private String inventoryServiceUrl;

    @Value("${services.bpo.url}")
    private String bpoServiceUrl;

    // Added the AI Service URL injected from properties
    @Value("${services.ai.url}")
    private String aiServiceUrl;

    @Value("${services.engagement.url}")
    private String engagementServiceUrl;

    @Bean
    public RouteLocator gatewayRoutes(RouteLocatorBuilder builder) {
        return builder.routes()
                .route("auth-service", r -> r.path("/api/auth/**")
                        .uri(authServiceUrl))

                .route("catalog-service", r -> r.path("/api/products/**")
                        .uri(catalogServiceUrl))

                .route("user-service", r -> r.path("/api/users/**")
                        .uri(userServiceUrl))

                .route("cart-service", r -> r.path("/api/cart/**")
                        .uri(orderServiceUrl))

                .route("order-service", r -> r.path("/api/orders/**")
                        .uri(orderServiceUrl))

                .route("payment-service", r -> r.path("/api/wallets/**")
                        .uri(paymentServiceUrl))

                .route("inventory-service", r -> r.path("/api/inventory/**")
                        .uri(inventoryServiceUrl))

                .route("bpo-service", r -> r.path("/api/bpo/**")
                        .uri(bpoServiceUrl))

                // The engagement-service MUST come before ai-service, because ai-service captures /api/v1/**
                .route("engagement-service", r -> r.path("/api/v1/engagement/**")
                        .uri(engagementServiceUrl))

                // Added the AI Service route (matches FastAPI prefix /api/v1)
                .route("ai-service", r -> r.path("/api/v1/**")
                        .uri(aiServiceUrl))
                .build();
    }

    @Bean
    public CorsWebFilter corsWebFilter() {
        CorsConfiguration corsConfig = new CorsConfiguration();

        corsConfig.setAllowedOrigins(List.of("http://localhost:3000"));
        corsConfig.setAllowedHeaders(List.of("*"));
        corsConfig.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"));
        corsConfig.setAllowCredentials(true);
        corsConfig.setExposedHeaders(List.of("X-Total-Count", "X-Cache", "Authorization"));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", corsConfig);

        return new CorsWebFilter(source);
    }
}