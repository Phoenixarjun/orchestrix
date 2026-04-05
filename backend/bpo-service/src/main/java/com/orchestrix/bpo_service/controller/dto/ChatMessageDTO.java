package com.orchestrix.bpo_service.controller.dto;

import com.fasterxml.jackson.annotation.JsonFormat;

import java.time.Instant;
import java.util.UUID;

/**
 * DTO for real-time chat messages flowing over WebSocket.
 *
 * <p>Inbound (client → /app/chat.sendMessage): ticketId, senderId, senderRole, content are required.
 * <p>Outbound (server → /topic/ticket/{ticketId}): all fields including server-set timestamp.
 *
 * @param ticketId   The UUID of the SupportTicket this message belongs to.
 * @param senderId   The userId of the sender (agent or customer).
 * @param senderRole Denormalized role (ROLE_BPO, ROLE_CUSTOMER, ROLE_ADMIN) for UI rendering.
 * @param content    The text body of the message.
 * @param timestamp  Server-authoritative timestamp; null on inbound, set by server on broadcast.
 */
public record ChatMessageDTO(
        UUID ticketId,
        String senderId,
        String senderRole,
        String content,
        @JsonFormat(shape = JsonFormat.Shape.STRING)
        Instant timestamp
) {
    /**
     * Factory method to construct the broadcast response DTO from the persisted entity.
     */
    public static ChatMessageDTO withTimestamp(
            UUID ticketId, String senderId, String senderRole, String content, Instant timestamp) {
        return new ChatMessageDTO(ticketId, senderId, senderRole, content, timestamp);
    }
}
