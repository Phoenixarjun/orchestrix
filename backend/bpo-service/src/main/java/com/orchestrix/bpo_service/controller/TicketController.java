package com.orchestrix.bpo_service.controller;

import com.orchestrix.bpo_service.controller.dto.TicketCreateRequest;
import com.orchestrix.bpo_service.controller.dto.TicketResolveRequest;
import com.orchestrix.bpo_service.controller.dto.TicketResponse;
import com.orchestrix.bpo_service.domain.model.SupportTicket;
import com.orchestrix.bpo_service.service.TicketService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/bpo/tickets")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class TicketController {

    private final TicketService ticketService;

    // 1. Customer creates a new ticket
    @PostMapping
    public ResponseEntity<TicketResponse> createTicket(
            @RequestHeader("X-User-Id") String customerId,
            @Valid @RequestBody TicketCreateRequest request) {
        SupportTicket created = ticketService.createTicket(customerId, request);
        return ResponseEntity.ok(mapToResponse(created));
    }

    // 2. Get a specific ticket by ID (Customer or Agent)
    @GetMapping("/{ticketId}")
    public ResponseEntity<TicketResponse> getTicketById(@PathVariable String ticketId) {
        UUID id;
        try {
            id = UUID.fromString(ticketId);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().build(); // 400 for malformed UUID
        }
        return ticketService.getTicketById(id)
                .map(ticket -> ResponseEntity.ok(mapToResponse(ticket)))
                .orElseGet(() -> ResponseEntity.notFound().build()); // 404 if not found
    }

    @PostMapping("/claim")
    public ResponseEntity<TicketResponse> claimTicket(@RequestHeader("X-User-Id") String agentId) {
        return ticketService.claimNextAvailableTicket(agentId)
                .map(ticket -> ResponseEntity.ok(mapToResponse(ticket)))
                .orElseGet(() -> ResponseEntity.noContent().build()); // 204 No Content if queue is empty
    }

    // 3. BPO Agent submits resolution and optional refund
    @PostMapping("/{ticketId}/resolve")
    public ResponseEntity<TicketResponse> resolveTicket(
            @PathVariable UUID ticketId,
            @RequestHeader("X-User-Id") String agentId,
            @Valid @RequestBody TicketResolveRequest request) {

        SupportTicket resolvedTicket = ticketService.resolveTicket(ticketId, agentId, request);
        return ResponseEntity.ok(mapToResponse(resolvedTicket));
    }

    // 4. BPO Agent views the current NEW pool (Table view in Dashboard)
    @GetMapping("/queue")
    public ResponseEntity<com.orchestrix.bpo_service.controller.dto.PaginatedResponse<TicketResponse>> getTicketQueue(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        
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
    public ResponseEntity<List<com.orchestrix.bpo_service.domain.model.TicketMessage>> getChatHistory(@PathVariable UUID ticketId) {
        return ResponseEntity.ok(ticketService.getChatHistory(ticketId));
    }

    private TicketResponse mapToResponse(SupportTicket ticket) {
        return new TicketResponse(
                ticket.getId(), ticket.getCustomerId(), ticket.getOrderId(),
                ticket.getCategory(), ticket.getStatus(), ticket.getAgentId(), ticket.getCreatedAt()
        );
    }
}