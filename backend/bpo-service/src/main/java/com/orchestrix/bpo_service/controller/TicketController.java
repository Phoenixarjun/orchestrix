package com.orchestrix.bpo_service.controller;

import com.orchestrix.bpo_service.controller.dto.TicketCreateRequest;
import com.orchestrix.bpo_service.controller.dto.TicketResolveRequest;
import com.orchestrix.bpo_service.controller.dto.TicketResponse;
import com.orchestrix.bpo_service.domain.model.SupportTicket;
import com.orchestrix.bpo_service.service.TicketService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/bpo/tickets")
@RequiredArgsConstructor
public class TicketController {

    private final TicketService ticketService;

    @PostMapping
    public ResponseEntity<TicketResponse> createTicket(
            @RequestHeader("X-User-Id") String customerId,
            @Valid @RequestBody TicketCreateRequest request) {
        SupportTicket created = ticketService.createTicket(customerId, request);
        return ResponseEntity.ok(mapToResponse(created));
    }

    @GetMapping("/{ticketId}")
    public ResponseEntity<TicketResponse> getTicketById(
            @PathVariable String ticketId,
            @RequestHeader(value = "X-User-Id", required = false) String userId,
            @RequestHeader(value = "X-User-Role", required = false) String role) {
        if (userId == null || userId.isBlank()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        UUID id;
        try {
            id = UUID.fromString(ticketId);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().build();
        }
        Optional<SupportTicket> ticketOpt = ticketService.getTicketById(id);
        if (ticketOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        SupportTicket ticket = ticketOpt.get();
        if (!canAccessTicket(ticket, userId, role)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return ResponseEntity.ok(mapToResponse(ticket));
    }

    @PostMapping("/claim")
    public ResponseEntity<TicketResponse> claimTicket(
            @RequestHeader("X-User-Id") String agentId,
            @RequestHeader(value = "X-User-Role", required = false) String role) {
        if (role != null && !isStaffRole(role)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return ticketService.claimNextAvailableTicket(agentId)
                .map(ticket -> ResponseEntity.ok(mapToResponse(ticket)))
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("/{ticketId}/resolve")
    public ResponseEntity<TicketResponse> resolveTicket(
            @PathVariable UUID ticketId,
            @RequestHeader("X-User-Id") String agentId,
            @RequestHeader(value = "X-User-Role", required = false) String role,
            @Valid @RequestBody TicketResolveRequest request) {
        if (role != null && !isStaffRole(role)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        if (request.issueRefund()) {
            return ResponseEntity.status(HttpStatus.NOT_IMPLEMENTED).build();
        }

        SupportTicket resolvedTicket = ticketService.resolveTicket(ticketId, agentId, request);
        return ResponseEntity.ok(mapToResponse(resolvedTicket));
    }

    @GetMapping("/queue")
    public ResponseEntity<com.orchestrix.bpo_service.controller.dto.PaginatedResponse<TicketResponse>> getTicketQueue(
            @RequestHeader(value = "X-User-Role", required = false) String role,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        if (role != null && !isStaffRole(role)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }

        org.springframework.data.domain.Page<SupportTicket> queuePage = ticketService.getQueue(page, size);
        List<TicketResponse> content = queuePage.getContent().stream()
                .map(this::mapToResponse)
                .toList();

        return ResponseEntity.ok(new com.orchestrix.bpo_service.controller.dto.PaginatedResponse<>(
                content, queuePage.getNumber(), queuePage.getSize(),
                queuePage.getTotalElements(), queuePage.getTotalPages()
        ));
    }

    // 5. Customer views their own tickets
    @GetMapping("/me")
    public ResponseEntity<com.orchestrix.bpo_service.controller.dto.PaginatedResponse<TicketResponse>> getMyTickets(
            @RequestHeader("X-User-Id") String customerId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
            
        org.springframework.data.domain.Page<SupportTicket> myTicketsPage = ticketService.getCustomerTickets(customerId, page, size);
        List<TicketResponse> content = myTicketsPage.getContent().stream()
                .map(this::mapToResponse)
                .toList();
                
        return ResponseEntity.ok(new com.orchestrix.bpo_service.controller.dto.PaginatedResponse<>(
                content, myTicketsPage.getNumber(), myTicketsPage.getSize(), 
                myTicketsPage.getTotalElements(), myTicketsPage.getTotalPages()
        ));
    }

    @GetMapping("/history")
    public ResponseEntity<com.orchestrix.bpo_service.controller.dto.PaginatedResponse<TicketResponse>> getTicketHistory(
            @RequestHeader("X-User-Id") String userId,
            @RequestHeader("X-User-Role") String role,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        org.springframework.data.domain.Page<SupportTicket> historyPage = ticketService.getHistory(userId, role, page, size);
        List<TicketResponse> content = historyPage.getContent().stream()
                .map(this::mapToResponse)
                .toList();
                
        return ResponseEntity.ok(new com.orchestrix.bpo_service.controller.dto.PaginatedResponse<>(
                content, historyPage.getNumber(), historyPage.getSize(), 
                historyPage.getTotalElements(), historyPage.getTotalPages()
        ));
    }

    @GetMapping("/{ticketId}/messages")
    public ResponseEntity<List<com.orchestrix.bpo_service.domain.model.TicketMessage>> getChatHistory(
            @PathVariable UUID ticketId,
            @RequestHeader(value = "X-User-Id", required = false) String userId,
            @RequestHeader(value = "X-User-Role", required = false) String role) {
        if (userId == null || userId.isBlank()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Optional<SupportTicket> ticketOpt = ticketService.getTicketById(ticketId);
        if (ticketOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (!canAccessTicket(ticketOpt.get(), userId, role)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return ResponseEntity.ok(ticketService.getChatHistory(ticketId));
    }

    private boolean isStaffRole(String role) {
        return "ROLE_ADMIN".equals(role) || "ROLE_BPO".equals(role);
    }

    private boolean canAccessTicket(SupportTicket ticket, String userId, String role) {
        if (isStaffRole(role)) {
            return true;
        }
        return userId.equals(ticket.getCustomerId()) || userId.equals(ticket.getAgentId());
    }

    private TicketResponse mapToResponse(SupportTicket ticket) {
        return new TicketResponse(
                ticket.getId(), ticket.getCustomerId(), ticket.getOrderId(),
                ticket.getCategory(), ticket.getStatus(), ticket.getAgentId(), ticket.getCreatedAt()
        );
    }
}