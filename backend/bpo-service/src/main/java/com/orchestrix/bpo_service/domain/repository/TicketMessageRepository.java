package com.orchestrix.bpo_service.domain.repository;

import com.orchestrix.bpo_service.domain.model.TicketMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface TicketMessageRepository extends JpaRepository<TicketMessage, UUID> {

    /**
     * Fetch the full, chronologically ordered chat history for a given ticket.
     * Used by agents when they open a ticket to see context before typing.
     */
    List<TicketMessage> findByTicketIdOrderByCreatedAtAsc(UUID ticketId);
}
