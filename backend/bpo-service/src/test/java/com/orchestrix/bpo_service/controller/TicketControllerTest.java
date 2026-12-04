package com.orchestrix.bpo_service.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orchestrix.bpo_service.controller.dto.TicketCreateRequest;
import com.orchestrix.bpo_service.controller.dto.TicketResolveRequest;
import com.orchestrix.bpo_service.domain.model.SupportTicket;
import com.orchestrix.bpo_service.domain.model.enums.TicketCategory;
import com.orchestrix.bpo_service.domain.model.enums.TicketStatus;
import com.orchestrix.bpo_service.service.TicketService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class TicketControllerTest {

    private MockMvc mockMvc;
    private ObjectMapper objectMapper;

    @Mock
    private TicketService ticketService;

    @InjectMocks
    private TicketController ticketController;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(ticketController).build();
        objectMapper = new ObjectMapper();
    }

    // ==================== Happy Paths ====================

    @Test
    void createTicket_withValidRequest_shouldReturn200() throws Exception {
        UUID ticketId = UUID.randomUUID();
        SupportTicket ticket = SupportTicket.builder()
                .id(ticketId)
                .customerId("customer-001")
                .orderId("ORD-12345")
                .category(TicketCategory.ORDER_INQUIRY)
                .status(TicketStatus.NEW)
                .description("Test description")
                .createdAt(Instant.now())
                .build();

        when(ticketService.createTicket(anyString(), any(TicketCreateRequest.class)))
                .thenReturn(ticket);

        String requestBody = """
                {
                    "orderId": "ORD-12345",
                    "category": "ORDER_INQUIRY",
                    "subject": "Test Subject",
                    "description": "Test Description"
                }
                """;

        mockMvc.perform(post("/api/bpo/tickets")
                        .header("X-User-Id", "customer-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ticketId.toString()))
                .andExpect(jsonPath("$.customerId").value("customer-001"))
                .andExpect(jsonPath("$.status").value("NEW"));
    }

    @Test
    void getTicketById_withValidId_shouldReturnTicket() throws Exception {
        UUID ticketId = UUID.randomUUID();
        SupportTicket ticket = SupportTicket.builder()
                .id(ticketId)
                .customerId("customer-001")
                .orderId("ORD-12345")
                .category(TicketCategory.ORDER_INQUIRY)
                .status(TicketStatus.NEW)
                .description("Test")
                .createdAt(Instant.now())
                .build();

        when(ticketService.getTicketById(ticketId)).thenReturn(Optional.of(ticket));

        mockMvc.perform(get("/api/bpo/tickets/{ticketId}", ticketId)
                        .header("X-User-Id", "customer-001")
                        .header("X-User-Role", "ROLE_CUSTOMER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ticketId.toString()))
                .andExpect(jsonPath("$.customerId").value("customer-001"));
    }

    @Test
    void getTicketById_forDifferentCustomer_shouldReturn403() throws Exception {
        UUID ticketId = UUID.randomUUID();
        SupportTicket ticket = SupportTicket.builder()
                .id(ticketId)
                .customerId("customer-001")
                .orderId("ORD-12345")
                .category(TicketCategory.ORDER_INQUIRY)
                .status(TicketStatus.NEW)
                .description("Test")
                .createdAt(Instant.now())
                .build();

        when(ticketService.getTicketById(ticketId)).thenReturn(Optional.of(ticket));

        mockMvc.perform(get("/api/bpo/tickets/{ticketId}", ticketId)
                        .header("X-User-Id", "customer-999")
                        .header("X-User-Role", "ROLE_CUSTOMER"))
                .andExpect(status().isForbidden());
    }

    @Test
    void resolveTicket_withIssueRefundTrue_shouldReturn501() throws Exception {
        UUID ticketId = UUID.randomUUID();
        String requestBody = """
                {
                    "resolutionNote": "Refund requested",
                    "issueRefund": true
                }
                """;

        mockMvc.perform(post("/api/bpo/tickets/{ticketId}/resolve", ticketId)
                        .header("X-User-Id", "agent-001")
                        .header("X-User-Role", "ROLE_BPO")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isNotImplemented());
    }

    @Test
    void claimTicket_withAvailableTicket_shouldReturnTicket() throws Exception {
        UUID ticketId = UUID.randomUUID();
        SupportTicket ticket = SupportTicket.builder()
                .id(ticketId)
                .agentId("agent-001")
                .status(TicketStatus.ASSIGNED)
                .category(TicketCategory.ORDER_INQUIRY)
                .description("Test")
                .createdAt(Instant.now())
                .build();

        when(ticketService.claimNextAvailableTicket("agent-001"))
                .thenReturn(Optional.of(ticket));

        mockMvc.perform(post("/api/bpo/tickets/claim")
                        .header("X-User-Id", "agent-001"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ticketId.toString()))
                .andExpect(jsonPath("$.agentId").value("agent-001"));
    }

    @Test
    void resolveTicket_withValidRequest_shouldResolveTicket() throws Exception {
        UUID ticketId = UUID.randomUUID();
        SupportTicket ticket = SupportTicket.builder()
                .id(ticketId)
                .agentId("agent-001")
                .status(TicketStatus.RESOLVED)
                .category(TicketCategory.ORDER_INQUIRY)
                .description("Test")
                .createdAt(Instant.now())
                .build();

        when(ticketService.resolveTicket(any(UUID.class), anyString(), any(TicketResolveRequest.class)))
                .thenReturn(ticket);

        String requestBody = """
                {
                    "resolutionNote": "Issue resolved",
                    "issueRefund": false
                }
                """;

        mockMvc.perform(post("/api/bpo/tickets/{ticketId}/resolve", ticketId)
                        .header("X-User-Id", "agent-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ticketId.toString()))
                .andExpect(jsonPath("$.status").value("RESOLVED"));
    }

    @Test
    void getTicketQueue_shouldReturnPaginatedResults() throws Exception {
        UUID ticketId = UUID.randomUUID();
        SupportTicket ticket = SupportTicket.builder()
                .id(ticketId)
                .status(TicketStatus.NEW)
                .category(TicketCategory.ORDER_INQUIRY)
                .description("Test")
                .createdAt(Instant.now())
                .build();

        org.springframework.data.domain.Page<SupportTicket> page =
                new org.springframework.data.domain.PageImpl<>(List.of(ticket));

        when(ticketService.getQueue(0, 20)).thenReturn(page);

        mockMvc.perform(get("/api/bpo/tickets/queue")
                        .param("page", "0")
                        .param("size", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.content[0].status").value("NEW"));
    }

    @Test
    void getTicketById_withNotFoundTicket_shouldReturn404() throws Exception {
        UUID ticketId = UUID.randomUUID();

        when(ticketService.getTicketById(ticketId)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/bpo/tickets/{ticketId}", ticketId)
                        .header("X-User-Id", "customer-001"))
                .andExpect(status().isNotFound());
    }

    @Test
    void claimTicket_withEmptyQueue_shouldReturn204() throws Exception {
        when(ticketService.claimNextAvailableTicket("agent-001"))
                .thenReturn(Optional.empty());

        mockMvc.perform(post("/api/bpo/tickets/claim")
                        .header("X-User-Id", "agent-001"))
                .andExpect(status().isNoContent());
    }

    // ==================== Negative Paths ====================

    @Test
    void getTicketById_withInvalidUuid_shouldReturn400() throws Exception {
        mockMvc.perform(get("/api/bpo/tickets/invalid-uuid")
                        .header("X-User-Id", "customer-001"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createTicket_withMissingHeader_shouldReturn400() throws Exception {
        String requestBody = """
                {
                    "orderId": "ORD-12345",
                    "category": "ORDER_INQUIRY",
                    "subject": "Test Subject",
                    "description": "Test Description"
                }
                """;

        mockMvc.perform(post("/api/bpo/tickets")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createTicket_withMissingRequiredFields_shouldReturn400() throws Exception {
        String requestBody = """
                {
                    "category": "ORDER_INQUIRY"
                }
                """;

        mockMvc.perform(post("/api/bpo/tickets")
                        .header("X-User-Id", "customer-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isBadRequest());
    }

    // ==================== Additional Tests ====================

    @Test
    void getMyTickets_shouldReturnCustomerTickets() throws Exception {
        UUID ticketId = UUID.randomUUID();
        SupportTicket ticket = SupportTicket.builder()
                .id(ticketId)
                .customerId("customer-001")
                .status(TicketStatus.NEW)
                .category(TicketCategory.ORDER_INQUIRY)
                .description("Test")
                .createdAt(Instant.now())
                .build();

        org.springframework.data.domain.Page<SupportTicket> page =
                new org.springframework.data.domain.PageImpl<>(List.of(ticket));

        when(ticketService.getCustomerTickets("customer-001", 0, 20)).thenReturn(page);

        mockMvc.perform(get("/api/bpo/tickets/me")
                        .header("X-User-Id", "customer-001")
                        .param("page", "0")
                        .param("size", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.content[0].customerId").value("customer-001"));
    }

    @Test
    void getTicketHistory_shouldReturnAgentHistory() throws Exception {
        UUID ticketId = UUID.randomUUID();
        SupportTicket ticket = SupportTicket.builder()
                .id(ticketId)
                .agentId("agent-001")
                .status(TicketStatus.RESOLVED)
                .category(TicketCategory.ORDER_INQUIRY)
                .description("Test")
                .createdAt(Instant.now())
                .build();

        org.springframework.data.domain.Page<SupportTicket> page =
                new org.springframework.data.domain.PageImpl<>(List.of(ticket));

        when(ticketService.getHistory("agent-001", "ROLE_AGENT", 0, 20)).thenReturn(page);

        mockMvc.perform(get("/api/bpo/tickets/history")
                        .header("X-User-Id", "agent-001")
                        .header("X-User-Role", "ROLE_AGENT")
                        .param("page", "0")
                        .param("size", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.content[0].agentId").value("agent-001"));
    }

    // ==================== Negative Branches (HTTP 400) ====================

    @Test
    void createTicket_withEmptyBody_shouldReturn400() throws Exception {
        mockMvc.perform(post("/api/bpo/tickets")
                        .header("X-User-Id", "customer-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createTicket_withNullCategory_shouldReturn400() throws Exception {
        String requestBody = """
                {
                    "orderId": "ORD-12345",
                    "category": null,
                    "subject": "Test Subject",
                    "description": "Test Description"
                }
                """;

        mockMvc.perform(post("/api/bpo/tickets")
                        .header("X-User-Id", "customer-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createTicket_withEmptySubject_shouldReturn400() throws Exception {
        String requestBody = """
                {
                    "orderId": "ORD-12345",
                    "category": "ORDER_INQUIRY",
                    "subject": "",
                    "description": "Test Description"
                }
                """;

        mockMvc.perform(post("/api/bpo/tickets")
                        .header("X-User-Id", "customer-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createTicket_withEmptyDescription_shouldReturn400() throws Exception {
        String requestBody = """
                {
                    "orderId": "ORD-12345",
                    "category": "ORDER_INQUIRY",
                    "subject": "Test Subject",
                    "description": ""
                }
                """;

        mockMvc.perform(post("/api/bpo/tickets")
                        .header("X-User-Id", "customer-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isBadRequest());
    }

    @Test
    void resolveTicket_withMissingHeader_shouldReturn400() throws Exception {
        UUID ticketId = UUID.randomUUID();
        String requestBody = """
                {
                    "resolutionNote": "Issue resolved",
                    "issueRefund": false
                }
                """;

        mockMvc.perform(post("/api/bpo/tickets/{ticketId}/resolve", ticketId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getMyTickets_withMissingHeader_shouldReturn400() throws Exception {
        mockMvc.perform(get("/api/bpo/tickets/me"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getTicketHistory_withMissingUserIdHeader_shouldReturn400() throws Exception {
        mockMvc.perform(get("/api/bpo/tickets/history")
                        .header("X-User-Role", "ROLE_AGENT"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getTicketHistory_withMissingRoleHeader_shouldReturn400() throws Exception {
        mockMvc.perform(get("/api/bpo/tickets/history")
                        .header("X-User-Id", "agent-001"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getTicketById_withMalformedUuid_shouldReturn400() throws Exception {
        mockMvc.perform(get("/api/bpo/tickets/12345")
                        .header("X-User-Id", "customer-001"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getTicketById_withNonNumericUuid_shouldReturn400() throws Exception {
        mockMvc.perform(get("/api/bpo/tickets/not-a-uuid-at-all")
                        .header("X-User-Id", "customer-001"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void claimTicket_withMissingHeader_shouldReturn400() throws Exception {
        mockMvc.perform(post("/api/bpo/tickets/claim"))
                .andExpect(status().isBadRequest());
    }
}
