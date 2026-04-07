package com.orchestrix.bpo_service.infrastructure.websocket;

import com.orchestrix.bpo_service.controller.SupportChatController;
import com.orchestrix.bpo_service.controller.dto.ChatMessageDTO;
import com.orchestrix.bpo_service.domain.model.TicketMessage;
import com.orchestrix.bpo_service.service.impl.TicketServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SupportChatControllerTest {

    @Mock
    private SimpMessagingTemplate messagingTemplate;

    @Mock
    private SimpMessageHeaderAccessor headerAccessor;

    @Mock
    private TicketServiceImpl ticketService;

    @InjectMocks
    private SupportChatController supportChatController;

    private UUID ticketId;
    private ChatMessageDTO validMessageDTO;
    private TicketMessage savedMessage;

    @BeforeEach
    void setUp() {
        ticketId = UUID.randomUUID();
        validMessageDTO = new ChatMessageDTO(
                ticketId,
                "sender-001",
                "CUSTOMER",
                "Hello, I need help",
                null
        );

        savedMessage = TicketMessage.builder()
                .id(UUID.randomUUID())
                .ticketId(ticketId)
                .senderId("sender-001")
                .senderRole("CUSTOMER")
                .content("Hello, I need help")
                .createdAt(Instant.now())
                .build();

        lenient().when(headerAccessor.getSessionId()).thenReturn("session-123");
    }

    @Test
    void sendMessage_ShouldPersistAndBroadcast() {
        when(ticketService.saveChatMessage(any(ChatMessageDTO.class))).thenReturn(savedMessage);

        supportChatController.sendMessage(validMessageDTO, headerAccessor);

        verify(ticketService).saveChatMessage(validMessageDTO);
        verify(messagingTemplate).convertAndSend(
                eq("/topic/ticket/" + savedMessage.getTicketId()),
                any(ChatMessageDTO.class)
        );
    }

    @Test
    void sendMessage_ShouldIncludeTimestamp() {
        when(ticketService.saveChatMessage(any(ChatMessageDTO.class))).thenReturn(savedMessage);

        supportChatController.sendMessage(validMessageDTO, headerAccessor);

        verify(messagingTemplate).convertAndSend(
                eq("/topic/ticket/" + savedMessage.getTicketId()),
                argThat((ChatMessageDTO dto) -> dto.timestamp() != null)
        );
    }

    @Test
    void fetchHistory_ShouldReturnHistory() {
        List<TicketMessage> history = List.of(savedMessage);
        when(ticketService.getChatHistory(ticketId)).thenReturn(history);

        supportChatController.fetchHistory(ticketId.toString(), headerAccessor);

        verify(ticketService).getChatHistory(ticketId);
        verify(messagingTemplate).convertAndSend(
                eq("/topic/ticket/" + ticketId + "/history"),
                eq(history)
        );
    }

    @Test
    void fetchHistory_WithInvalidUuid_ShouldThrow() {
        assertThrows(IllegalArgumentException.class, () ->
                supportChatController.fetchHistory("not-a-uuid", headerAccessor));
    }

    @Test
    void sendMessage_WhenPersistenceFails_ShouldNotBroadcast() {
        when(ticketService.saveChatMessage(any(ChatMessageDTO.class)))
                .thenThrow(new RuntimeException("DB error"));

        assertThrows(RuntimeException.class, () ->
                supportChatController.sendMessage(validMessageDTO, headerAccessor));

        verify(messagingTemplate, never()).convertAndSend(anyString(), any(Object.class));
    }
}
