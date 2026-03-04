package com.orchestrix.api_gateway.config;

import com.orchestrix.api_gateway.filter.AuthenticationFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.function.RequestPredicates;
import org.springframework.web.servlet.function.RouterFunction;
import org.springframework.web.servlet.function.ServerResponse;
import org.springframework.cloud.gateway.server.mvc.handler.GatewayRouterFunctions;
import org.springframework.cloud.gateway.server.mvc.handler.HandlerFunctions;
import org.springframework.cloud.gateway.server.mvc.filter.BeforeFilterFunctions;

import java.net.URI;

@Configuration
public class GatewayConfig {

    private final AuthenticationFilter authenticationFilter;

    public GatewayConfig(AuthenticationFilter authenticationFilter) {
        this.authenticationFilter = authenticationFilter;
    }

    @Bean
    public RouterFunction<ServerResponse> gatewayRoutes() {
        return GatewayRouterFunctions.route("auth-service")
                // Public route - No Filter
                .route(RequestPredicates.path("/api/auth/**"), HandlerFunctions.http())
                .before(BeforeFilterFunctions.uri(URI.create("http://localhost:9001")))
                .build()
                // Protected route example - Filter Applied
                .and(GatewayRouterFunctions.route("order-service")
                        .route(RequestPredicates.path("/api/orders/**"), HandlerFunctions.http())
                        .filter(authenticationFilter)
                        .before(BeforeFilterFunctions.uri(URI.create("http://localhost:9002")))
                        .build());
    }
}