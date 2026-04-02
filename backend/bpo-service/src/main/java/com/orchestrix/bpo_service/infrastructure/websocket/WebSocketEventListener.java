package com.orchestrix.bpo_service.infrastructure.websocket;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.EventListener;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

/**
 * Listens to STOMP WebSocket lifecycle events to maintain ephemeral agent
 * presence in a Redis Set. This is the authoritative source of truth for
 * which BPO agents are currently online for the Smart Router.
 *
 * <p>Clients MUST pass the agent's userId in the STOMP CONNECT headers:
 * <pre>
 *   CONNECT
 *   login: agent-uuid-here
 *   ...
 * </pre>
 * The Spring Security Principal can also be used when security is integrated.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WebSocketEventListener {

    private final StringRedisTemplate redisTemplate;

    @Value("${bpo.redis.online-agents-key:bpo:online_agents}")
    private String onlineAgentsKey;

    /**
     * On STOMP CONNECTED: add the agent's userId to the Redis online-set.
     * The login header is the agent UUID, consistent with our JWT subject.
     */
    @EventListener
    public void handleSessionConnected(SessionConnectedEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String userId = resolveUserId(accessor);

        if (userId == null) {
            log.warn("[WS_LISTENER] A STOMP session connected without a userId in headers – skipping presence tracking.");
            return;
        }

        redisTemplate.opsForSet().add(onlineAgentsKey, userId);
        log.info("[WS_LISTENER] Agent '{}' came ONLINE. Session: {}", userId, accessor.getSessionId());
    }

    /**
     * On STOMP DISCONNECT: remove the agent's userId from the Redis online-set.
     * This is fired even on abrupt disconnections (e.g., browser tab closed).
     */
    @EventListener
    public void handleSessionDisconnect(SessionDisconnectEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String userId = resolveUserId(accessor);

        if (userId == null) {
            log.warn("[WS_LISTENER] A STOMP session disconnected without a resolvable userId.");
            return;
        }

        redisTemplate.opsForSet().remove(onlineAgentsKey, userId);
        log.info("[WS_LISTENER] Agent '{}' went OFFLINE. Session: {}", userId, accessor.getSessionId());
    }

    /**
     * Resolves the agent's userId from STOMP headers.
     * Priority: STOMP 'login' header → Spring Security Principal
     */
    private String resolveUserId(StompHeaderAccessor accessor) {
        // 1. Preferred: STOMP 'login' header (set by STOMP client on CONNECT frame)
        String login = accessor.getLogin();
        if (login != null && !login.isBlank()) {
            return login;
        }

        // 2. Fallback: Spring Security Principal name (if security filter is integrated)
        if (accessor.getUser() != null) {
            return accessor.getUser().getName();
        }

        return null;
    }
}
