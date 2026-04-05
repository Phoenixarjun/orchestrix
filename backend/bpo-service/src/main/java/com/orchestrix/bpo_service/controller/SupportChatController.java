package com.orchestrix.bpo_service.controller;

import com.orchestrix.bpo_service.controller.dto.ChatMessageDTO;
import com.orchestrix.bpo_service.domain.model.TicketMessage;
import com.orchestrix.bpo_service.service.TicketService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.util.List;

/**
 * WebSocket STOMP controller for the real-time support chat channel.
 *
 * <p>All inbound destinations are prefixed with /app (set in WebSocketConfig).
 * Actual client sends to: {@code /app/chat.sendMessage}
 *
 * <p>Broker pushes outbound messages to: {@code /topic/ticket/{ticketId}}
 * All parties subscribed to a ticket's topic (agent + customer) receive every message.
 */
@Slf4j
@Controller
@RequiredArgsConstructor
public class SupportChatController {

    private final TicketService ticketService;
    private final SimpMessagingTemplate messagingTemplate;

    /**
     * Handles a new chat message sent by either a customer or a BPO agent.
     *
     * <p>Flow:
     * <ol>
     *   <li>Receives the inbound payload via STOMP.</li>
     *   <li>Persists the message to Postgres via TicketService.</li>
     *   <li>Broadcasts the persisted message (with server timestamp) to all
     *       parties subscribed to {@code /topic/ticket/{ticketId}}.</li>
     * </ol>
     *
     * <p>Client STOMP send destination: {@code /app/chat.sendMessage}
     * Client STOMP subscribe destination: {@code /topic/ticket/{ticketId}}
     *
     * @param inboundMessage The message payload from the STOMP client.
     * @param headerAccessor For audit/logging of the sender's session.
     */
    @MessageMapping("/chat.sendMessage")
    public void sendMessage(
            @Payload ChatMessageDTO inboundMessage,
            SimpMessageHeaderAccessor headerAccessor) {

        log.debug("[CHAT_CTRL] Message from '{}' on ticket {}",
                inboundMessage.senderId(), inboundMessage.ticketId());

        // 1. Persist to DB for audit trail and AI summarization context
        TicketMessage saved = ticketService.saveChatMessage(inboundMessage);

        // 2. Build the outbound broadcast DTO with the server-authoritative timestamp
        ChatMessageDTO outbound = ChatMessageDTO.withTimestamp(
                saved.getTicketId(),
                saved.getSenderId(),
                saved.getSenderRole(),
                saved.getContent(),
                saved.getCreatedAt()
        );

        // 3. Broadcast to ticket-specific topic (all subscribers on this ticket see it)
        String destination = "/topic/ticket/" + saved.getTicketId();
        messagingTemplate.convertAndSend(destination, outbound);

        log.debug("[CHAT_CTRL] Broadcast message {} to '{}'", saved.getId(), destination);
    }

    /**
     * Handles a request to fetch the historical chat for a ticket when a chat window opens.
     * Client sends to: {@code /app/chat.history/{ticketId}}
     * Server responds on: {@code /topic/ticket/{ticketId}/history}
     *
     * <p>This is a one-shot request-response over WebSocket, avoiding a separate REST roundtrip
     * when the agent or customer opens the chat UI.
     *
     * @param ticketId The UUID of the ticket whose history to fetch.
     */
    @MessageMapping("/chat.history/{ticketId}")
    public void fetchHistory(
            @DestinationVariable String ticketId,
            SimpMessageHeaderAccessor headerAccessor) {

        log.debug("[CHAT_CTRL] History request for ticket {} from session {}",
                ticketId, headerAccessor.getSessionId());

        java.util.UUID id = java.util.UUID.fromString(ticketId);
        List<com.orchestrix.bpo_service.domain.model.TicketMessage> history =
                ticketService instanceof com.orchestrix.bpo_service.service.impl.TicketServiceImpl impl
                        ? impl.getChatHistory(id)
                        : List.of(); // Graceful fallback

        messagingTemplate.convertAndSend("/topic/ticket/" + ticketId + "/history", history);
    }
}
