package com.orchestrix.bpo_service.infrastructure.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/**
 * WebSocket/STOMP configuration for the BPO Real-Time Support Engine.
 *
 * <p>Topology:
 * <ul>
 *   <li>/app          – Client → Server (handled by @MessageMapping controllers)</li>
 *   <li>/topic/...    – Broadcast destinations (ticket chat rooms)</li>
 *   <li>/queue/...    – Point-to-point agent notifications (auto-assignment)</li>
 *   <li>/ws-support   – STOMP handshake endpoint (SockJS fallback enabled)</li>
 * </ul>
 */
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        // Enable a simple in-memory broker for both broadcast and point-to-point channels
        registry.enableSimpleBroker("/topic", "/queue");

        // All messages from clients bound for @MessageMapping methods must be prefixed with /app
        registry.setApplicationDestinationPrefixes("/app");

        // Enables /user/{userId}/queue/... notation for targeted messages via SimpMessagingTemplate
        registry.setUserDestinationPrefix("/user");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws-support")
                // Restrict to authorized origins (Frontend on port 3000)
                .setAllowedOriginPatterns("http://localhost:3000")
                // SockJS fallback for browsers without native WebSocket support
                .withSockJS();
    }
}
