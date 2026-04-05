# Phase 8: BPO Service, Real-Time Chat, and Resolution Governance

> **Architectural Handover Document**  
> **Version:** 1.0  
> **Date:** April 2026  
> **Authors:** Principal Technical Writer & Architect  
> **Status:** Production Ready

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [WebSocket Architecture](#2-websocket-architecture)
3. [UI/UX Flow](#3-uiux-flow)
4. [Kafka Integration & Saga Orchestration](#4-kafka-integration--saga-orchestration)
5. [File Inventory](#5-file-inventory)
6. [Ticket State Machine](#6-ticket-state-machine)
7. [SLA Watchdog Service](#7-sla-watchdog-service)
8. [Security Considerations](#8-security-considerations)
9. [Operational Runbook](#9-operational-runbook)

---

## 1. Executive Summary

### Phase Overview

Phase 8 delivers a fully-featured **Business Process Outsourcing (BPO) Service** that enables real-time customer support operations within the Orchestrix e-commerce platform. The service provides:

- **Live Chat Infrastructure** via WebSocket (STOMP over SockJS)
- **Agent Queue Management** with automatic ticket routing
- **SLA Monitoring** with automatic escalation
- **Saga-Integrated Resolution** with optional refund triggers
- **Audit Trail Logging** via interaction logs

### Key Capabilities

| Capability | Implementation |
|------------|----------------|
| Real-time messaging | STOMP/WebSocket with Redis-backed presence |
| Auto-ticket routing | Least-busy agent algorithm via Redis |
| SLA enforcement | Scheduled watchdog (20-min threshold) |
| Refund resolution | Kafka outbox → Saga Orchestrator |
| Audit compliance | Interaction log serialization into resolution |

### System Topology

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           ORCHESTRIX BPO ECOSYSTEM                          │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────┐     ┌───────────────────┐     ┌────────────────────┐   │
│  │   Customer  │     │   BPO Agent UI    │     │   Saga Orchestrator │   │
│  │   Portal    │     │   (Next.js)       │     │   (Java)           │   │
│  └──────┬──────┘     └─────────┬─────────┘     └─────────┬──────────┘   │
│         │                       │                         │               │
│         │ REST                  │ STOMP/WebSocket          │ Kafka         │
│         │ POST /tickets         │ /app/chat.sendMessage   │ manual-      │
│         ▼                       ▼                         │ override-cmds │
│  ┌─────────────────────────────────────────────────────┐  │               │
│  │              BPO SERVICE (Port 9007)                 │  │               │
│  │  ┌──────────┐  ┌────────────┐  ┌────────────────┐  │◄─┘               │
│  │  │  REST    │  │  WebSocket │  │  Outbox Relay  │  │                  │
│  │  │ Controller│  │  Controller │  │  Worker (2s)  │  │                  │
│  │  └────┬─────┘  └─────┬──────┘  └───────┬────────┘  │                  │
│  │       │               │                  │             │                  │
│  │  ┌────┴───────────────┴──────────────────┴────────┐  │                  │
│  │  │              TicketServiceImpl                 │  │                  │
│  │  │  • Auto-assignment (Redis)                     │  │                  │
│  │  │  • Chat broadcast                              │  │                  │
│  │  │  • Outbox event creation                       │  │                  │
│  │  └────┬───────────────┬──────────────────┬───────┘  │                  │
│  │       │               │                  │           │                  │
│  │  ┌────┴────┐   ┌─────┴──────┐   ┌─────┴────────┐  │                  │
│  │  │PostgreSQL│   │   Redis    │   │    Kafka      │  │                  │
│  │  │ bpo_db   │   │  presence  │   │  Outbox events│  │                  │
│  │  └──────────┘   └────────────┘   └───────────────┘  │                  │
│  └─────────────────────────────────────────────────────┘                  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. WebSocket Architecture

### 2.1 Technology Stack

| Component | Technology | Purpose |
|-----------|------------|---------|
| Protocol | STOMP over SockJS | Enterprise messaging with fallback for corporate proxies |
| Broker | Embedded Spring WebSocket | In-process STOMP broker |
| Client | `@stomp/stompjs` + `sockjs-client` | Browser WebSocket client |
| Presence | Redis Set | Online agent tracking |
| Session | Single STOMP Client per app | Via React Context singleton |

### 2.2 STOMP Endpoints

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           STOMP ENDPOINT TOPOLOGY                           │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  /app (Client → Server Message Mapping)                                     │
│  ├── /app/chat.sendMessage          Agent/Customer sends chat message      │
│  └── /app/chat.history/{ticketId}   Agent requests chat history            │
│                                                                             │
│  /topic (Broadcast Destinations)                                            │
│  └── /topic/ticket/{ticketId}     All participants in a ticket chat room   │
│                                                                             │
│  /queue (Point-to-Point for Agents)                                        │
│  └── /queue/agent/{agentId}/tickets  Auto-assignment notifications         │
│                                                                             │
│  /user (User-Specific Destinations)                                         │
│  └── /user/queue/...           STOMP user queue (Spring Security)         │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 2.3 WebSocket Configuration (`WebSocketConfig.java`)

```java
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    // STOMP endpoint: ws://host:9007/ws-support
    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws-support")
                .setAllowedOriginPatterns("*")  // Restrict in production
                .withSockJS();                  // SockJS fallback
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.setApplicationDestinationPrefixes("/app");   // Client → Server
        registry.enableSimpleBroker("/topic", "/queue");     // Server → Client
        registry.setUserDestinationPrefix("/user");          // Per-user routing
    }
}
```

### 2.4 Redis Presence Management

Agent online/offline status is tracked via a Redis Set:

| Key | Type | Operations |
|-----|------|------------|
| `bpo:online_agents` | Set | `SADD` (connect), `SREM` (disconnect), `SMEMBERS` (routing) |

**Event Lifecycle:**

```
Agent STOMP CONNECT
  → WebSocketEventListener.onWebSocketConnect()
  → Redis SADD bpo:online_agents {agentId}
  → Agent eligible for auto-assignment

Agent STOMP DISCONNECT
  → WebSocketEventListener.onWebSocketDisconnect()
  → Redis SREM bpo:online_agents {agentId}
  → Agent removed from routing pool
```

### 2.5 Auto-Assignment Algorithm (Least-Busy)

```java
// TicketServiceImpl.java - Smart Router
public void assignTicketToAgent(SupportTicket ticket) {
    // 1. Fetch all online agents from Redis
    Set<String> onlineAgentIds = redisTemplate.opsForSet()
        .members("bpo:online_agents");

    // 2. Query DB for agent with fewest ASSIGNED/IN_PROGRESS tickets
    String leastBusyAgent = supportTicketRepository
        .findLeastBusyAgent(onlineAgentIds, 
            List.of(TicketStatus.ASSIGNED, TicketStatus.IN_PROGRESS));

    // 3. Assign and broadcast
    ticket.setAgentId(leastBusyAgent);
    ticket.setStatus(TicketStatus.ASSIGNED);

    // 4. STOMP notification to agent
    messagingTemplate.convertAndSend(
        "/queue/agent/" + leastBusyAgent + "/tickets",
        new AutoAssignmentNotification(ticket)
    );
}
```

### 2.6 STOMP Message Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         MESSAGE FLOW: SEND MESSAGE                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  Customer/Agent types message                                               │
│          │                                                                   │
│          ▼                                                                   │
│  useBpoSocket.sendMessage(ticketId, content, senderId, role)               │
│          │                                                                   │
│          ▼                                                                   │
│  client.publish('/app/chat.sendMessage', {                                  │
│    ticketId, senderId, senderRole, content                                   │
│  })                                                                        │
│          │                                                                   │
│          ▼                                                                   │
│  SupportChatController@MessageMapping                                         │
│          │                                                                   │
│          ├──► TicketMessage saved to PostgreSQL                              │
│          │                                                                   │
│          └──► Broadcast to /topic/ticket/{ticketId}                         │
│                    │                                                         │
│                    ▼                                                         │
│              All subscribers receive message                                  │
│              LiveChatArea appends to local state                             │
│              Auto-scroll triggers                                           │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. UI/UX Flow

### 3.1 Component Architecture

```
src/features/bpo/
├── types/bpo.types.ts           # All TypeScript interfaces, enums, constants
├── store/bpoStore.ts            # Zustand global state (7 slices)
├── context/
│   └── BpoSocketProvider.tsx    # STOMP singleton + React Context
├── hooks/
│   └── useBpoSocket.ts          # Thin hook wrapper (1 line)
├── api/
│   └── bpo.api.ts               # REST API layer
└── components/
    ├── LiveChatArea.tsx         # Real-time chat UI
    ├── TicketQueueTable.tsx     # AG Grid queue for agents
    ├── MyTicketsTable.tsx       # Customer ticket list
    ├── ResolutionForm.tsx        # Saga refund resolution form
    ├── InteractionLogManager.tsx # Agent call/email/message logging
    ├── Customer360.tsx           # Customer + Order + Ticket info panel
    ├── CreateTicketForm.tsx      # New ticket submission
    ├── HistoryGridWrapper.tsx    # AG Grid history (with ResizeObserver guard)
    └── Skeletons.tsx            # Loading states
```

### 3.2 WebSocket Context Singleton

Only **one STOMP `Client`** instance exists per app session, injected via `BpoSocketContext`. All components consume from this context.

```typescript
// BpoSocketProvider.tsx
const BpoSocketContext = createContext<BpoSocketContextValue | null>(null);

// Singleton STOMP client
const client = new Client({
  webSocketFactory: () => new SockJS(WS_ENDPOINT),  // http://localhost:9007/ws-support
  reconnectDelay: 5000,                            // Auto-reconnect every 5s
});

// onConnect: Subscribe to agent's auto-assignment queue
client.onConnect = () => {
  setIsConnected(true);
  client.subscribe(`/queue/agent/${userId}/tickets`, (message) => {
    const ticket = JSON.parse(message.body);
    toast.success('New ticket auto-assigned!', {
      action: { label: 'View', onClick: () => navigate(`/bpo-dashboard/tickets/${ticket.id}`) }
    });
    mutate((key) => typeof key === 'string' && key.includes('/tickets'));
  });
};
```

### 3.3 Chat Message Lifecycle

```
Component Mount
     │
     ▼
SWR fetches GET /api/bpo/tickets/{ticketId}/messages (revalidateOnFocus: false)
     │
     ▼
setMessages([...history].sort ASC by timestamp)
     │
     ▼
WebSocket subscribes to /topic/ticket/{ticketId}
     │
     ▼
User sends message ─────► Optimistic Update (immediate UI)
     │                          │
     ▼                          ▼
STOMP /app/chat.sendMessage   Message appears instantly
     │
     ▼
Server echoes via /topic/ticket/{ticketId}
     │
     ├──► Replaces optimistic entry (dedup by content + senderId)
     │
     ▼
scrollAnchorRef.scrollIntoView({ behavior: 'smooth' })
```

### 3.4 Optimistic Updates & Deduplication

Messages sent optimistically are matched and replaced when the server echo arrives:

```typescript
// LiveChatArea.tsx
const optimisticIdx = prev.findIndex(
  (m) => !m.id && m.content === msg.content && m.senderId === msg.senderId
);

if (optimisticIdx !== -1) {
  const next = [...prev];
  next[optimisticIdx] = msg;  // Replace with server-authoritative message
  return next;
}
```

### 3.5 SWR Cache Invalidation

Broad invalidation pattern ensures all ticket-related views stay in sync:

```typescript
// BpoSocketProvider.tsx - on auto-assignment
mutate((key: unknown) =>
  typeof key === 'string' && key.includes('/tickets')
);
```

This revalidates:
- `TicketQueueTable` (agent queue)
- `MyTicketsTable` (customer tickets)
- Chat history (if cached)

### 3.6 Sonner Toast Integration

```typescript
toast.success('New ticket auto-assigned!', {
  description: `Ticket ${ticketId.substring(0,8).toUpperCase()} (${category}) has been routed to you.`,
  duration: 8000,
  action: {
    label: 'View',
    onClick: () => {
      window.location.href = `/bpo-dashboard/tickets/${ticketId}`;
    },
  },
});
```

### 3.7 Scroll Behavior

```typescript
// Invisible anchor at bottom of message list
<div ref={scrollAnchorRef} className="h-1" />

// After each message update
useEffect(() => {
  scrollAnchorRef.current?.scrollIntoView({ behavior: 'smooth' });
}, [messages]);
```

**Critical Fix:** The message container uses `flex flex-col justify-start` with `overflow-y-auto`. Previous `justify-end` approach pushed new messages upward incorrectly.

### 3.8 Resolution Form & Saga Integration

```typescript
// ResolutionForm.tsx - handleFormSubmit
const fullNote = serializeInteractionLogs(activeTicket.interactionLogs) + 
                 '\n\n=== RESOLUTION ===\n' + 
                 data.resolutionNote;

onSubmit({
  resolutionNote: fullNote,
  issueRefund: data.issueRefund,  // Triggers Saga refund workflow
});

// Zustand action
resolveTicket: async (ticketId, request) => {
  const response = await post('/api/bpo/tickets/{ticketId}/resolve', request);
  // Backend triggers: Kafka outbox → Saga Orchestrator → Refund step
  return response;
};
```

---

## 4. Kafka Integration & Saga Orchestration

### 4.1 Transactional Outbox Pattern

The BPO Service uses the **Transactional Outbox Pattern** to ensure reliable event delivery to Kafka:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        OUTBOX PATTERN FLOW                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  Ticket Resolved with Refund                                                │
│          │                                                                   │
│          ▼                                                                   │
│  ┌───────────────────────────────────────┐                                  │
│  │      Single Database Transaction        │                                  │
│  │  ┌─────────────────┐ ┌─────────────┐  │                                  │
│  │  │  Ticket.status  │ │ OutboxEvent │  │                                  │
│  │  │  = RESOLVED     │ │ { payload } │  │                                  │
│  │  └────────┬────────┘ └──────┬──────┘  │                                  │
│  └───────────┼─────────────────┼──────────┘                                  │
│              └────────┬────────┘                                             │
│                       ▼                                                     │
│              COMMIT (atomic)                                                 │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │              BpoOutboxRelayWorker (Scheduled: 2000ms)                │   │
│  │                                                                       │   │
│  │  1. SELECT * FROM bpo_outbox_events                                  │   │
│  │     WHERE processed = false                                          │   │
│  │     ORDER BY id LIMIT 50                                             │   │
│  │     FOR UPDATE SKIP LOCKED  ← Concurrent workers don't block         │   │
│  │                                                                       │   │
│  │  2. For each event:                                                  │   │
│  │     kafkaTemplate.send('manual-override-commands', payload)          │   │
│  │     UPDATE bpo_outbox_events SET processed = true                     │   │
│  │                                                                       │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Kafka Topics

| Topic | Purpose | Consumer |
|-------|---------|----------|
| `manual-override-commands` | Refund resolution commands | Saga Orchestrator |
| `bpo-sla-events` | SLA breach escalation events | Admin monitoring |

### 4.3 Outbox Event Payload

```java
OutboxEvent event = OutboxEvent.builder()
    .aggregateId(ticket.getId().toString())
    .aggregateType("manual-override-commands")  // Kafka topic
    .eventType("REFUND_REQUESTED")
    .payload(jsonPayload)  // Contains { ticketId, orderId, refundAmount }
    .build();

outboxEventRepository.save(event);
```

### 4.4 Saga Resolution Flow

```
Agent clicks "Resolve & Issue Refund"
          │
          ▼
POST /api/bpo/tickets/{ticketId}/resolve
{
  "issueRefund": true,
  "resolutionNote": "Customer confirmed item never arrived. Full refund issued."
}
          │
          ▼
TicketServiceImpl.resolveTicket()
  │
  ├──► Ticket.status = RESOLVED (in same transaction)
  │
  └──► OutboxEvent INSERT (manual-override-commands) (same transaction)
          │
          ▼
BpoOutboxRelayWorker (polls every 2s)
          │
          ▼
Kafka: manual-override-commands
{
  "ticketId": "uuid",
  "orderId": "ORD-12345",
  "type": "REFUND_REQUESTED",
  "agentId": "agent-001"
}
          │
          ▼
Saga Orchestrator
  │
  ├──► Validate order exists
  ├──► Execute refund step
  ├──► Compensate if failure
  └──► Emit SagaResultEvent
```

---

## 5. File Inventory

### 5.1 Backend (Java) - `backend/bpo-service/`

| File | Type | Lines | Purpose |
|------|------|-------|---------|
| `WebSocketConfig.java` | Config | 44 | STOMP/WebSocket broker setup |
| `WebSocketEventListener.java` | Component | 90 | Redis agent presence tracking |
| `SupportChatController.java` | Controller | 104 | WebSocket/STOMP message handlers |
| `TicketController.java` | Controller | 129 | REST API endpoints |
| `SlaWatchdogService.java` | Service | 142 | SLA monitoring & escalation |
| `TicketServiceImpl.java` | Service | 292 | Core business logic |
| `SupportTicket.java` | Entity | 56 | Main domain model |
| `TicketMessage.java` | Entity | 56 | Chat persistence |
| `TicketStatus.java` | Enum | 20 | State machine states |
| `TicketCategory.java` | Enum | 28 | Support categories |
| `OutboxEvent.java` | Entity | 50 | Transactional outbox |
| `InteractionLog.java` | Entity | 45 | Audit trail |
| `BpoOutboxRelayWorker.java` | Worker | 58 | Kafka relay (scheduled) |
| `BpoKafkaPublisher.java` | Publisher | 30 | Deprecated direct Kafka (avoid) |
| `SupportTicketRepository.java` | Repository | 81 | Complex queries with SKIP LOCKED |
| `application.yml` | Config | 51 | Service configuration |

### 5.2 Frontend (TypeScript) - `frontend/orchestrix-web/src/features/bpo/`

| File | Type | Lines | Purpose |
|------|------|-------|---------|
| `types/bpo.types.ts` | Types | ~200 | All TS interfaces, enums, constants |
| `store/bpoStore.ts` | Store | ~200 | Zustand global state (7 slices) |
| `context/BpoSocketProvider.tsx` | Context | ~180 | STOMP singleton + Context Provider |
| `hooks/useBpoSocket.ts` | Hook | 3 | Thin wrapper returning context |
| `api/bpo.api.ts` | API | ~150 | REST API layer |
| `components/LiveChatArea.tsx` | Component | 545 | Real-time chat UI |
| `components/TicketQueueTable.tsx` | Component | ~150 | AG Grid agent queue |
| `components/MyTicketsTable.tsx` | Component | ~100 | Customer ticket list |
| `components/ResolutionForm.tsx` | Component | ~120 | Saga refund resolution |
| `components/InteractionLogManager.tsx` | Component | ~130 | Agent interaction logging |
| `components/Customer360.tsx` | Component | ~100 | Customer + Order info panel |
| `components/CreateTicketForm.tsx` | Component | ~80 | New ticket submission |
| `components/HistoryGridWrapper.tsx` | Component | ~100 | AG Grid with ResizeObserver guard |
| `components/TicketBadge.tsx` | Component | ~80 | Status/Category pill badges |
| `components/Skeletons.tsx` | Component | ~150 | 6 skeleton loading states |

### 5.3 Modified Files

| File | Changes |
|------|---------|
| `backend/saga-orchestrator/` | Added Kafka consumer for `manual-override-commands` topic |
| `frontend/orchestrix-web/` | Added BPO feature module |

---

## 6. Ticket State Machine

```
                    ┌─────────────────────────────────────────────────┐
                    │                  SLA BREACH                      │
                    │              (20 min threshold)                   │
                    └──────────────────────┬──────────────────────────┘
                                           │
                                           ▼
    ┌──────────────────────────────────────────────────────────────────────┐
    │                                                                        │
    ▼                                                                        │
  NEW ─────────────► ASSIGNED ─────────────► IN_PROGRESS ─────────────► RESOLVED
    │                   │                        │                        │
    │                   │                       │                        │
    │                   │                       │                        │
    │                   │                       │                        ▼
    │                   │                       │                    CLOSED
    │                   │                       │
    │                   │                       │
    │                   │                       │
    └───────────────────┴───────────────────────┘
                    │
                    ▼
              ESCALATED
         (Admin triage only)
```

### 6.1 State Definitions

| State | Description | Transitions To |
|-------|-------------|----------------|
| `NEW` | Unassigned, in queue pool | `ASSIGNED` (auto/claim), `ESCALATED` (SLA) |
| `ASSIGNED` | Claimed by or auto-assigned to agent | `IN_PROGRESS`, `NEW` (unassign) |
| `IN_PROGRESS` | Agent actively working the ticket | `RESOLVED` |
| `ESCALATED` | SLA breached, admin triage required | `ASSIGNED`, `RESOLVED` |
| `RESOLVED` | Agent resolved, optionally with refund | `CLOSED` |
| `CLOSED` | Customer confirmed or auto-closed | (terminal) |

### 6.2 State Transition Rules

```java
// TicketServiceImpl.java
public void claimTicket(String agentId) {
    SupportTicket ticket = supportTicketRepository
        .findNextAvailableTicketAndLock();  // FOR UPDATE SKIP LOCKED
    
    ticket.setStatus(TicketStatus.ASSIGNED);
    ticket.setAgentId(agentId);
}

public void startWorking(String agentId, UUID ticketId) {
    SupportTicket ticket = findById(ticketId);
    validateAgentOwnership(agentId, ticket);  // Must own ticket
    ticket.setStatus(TicketStatus.IN_PROGRESS);
}

public void resolveTicket(String agentId, UUID ticketId, ResolveTicketRequest request) {
    SupportTicket ticket = findById(ticketId);
    validateAgentOwnership(agentId, ticket);
    
    ticket.setStatus(TicketStatus.RESOLVED);
    
    if (request.issueRefund()) {
        createOutboxEvent(ticket, "REFUND_REQUESTED");
    }
}
```

---

## 7. SLA Watchdog Service

### 7.1 Configuration

```yaml
bpo:
  sla:
    threshold-minutes: 20  # Configurable via environment
```

### 7.2 Watchdog Logic

```java
@Scheduled(fixedRate = 60000)  // Every 60 seconds
public void scanForSlaBreaches() {
    List<SupportTicket> neglected = supportTicketRepository
        .findNeglectedTickets(
            Duration.ofMinutes(slaThresholdMinutes),
            List.of(TicketStatus.NEW)
        );
    
    for (SupportTicket ticket : neglected) {
        ticket.setStatus(TicketStatus.ESCALATED);
        ticket.setAgentId(null);  // Unassign
        
        // Publish SLA breach event
        outboxEventRepository.save(
            OutboxEvent.builder()
                .aggregateId(ticket.getId().toString())
                .aggregateType("bpo-sla-events")
                .eventType("TICKET_ESCALATED")
                .payload(/* JSON with breach details */)
                .build()
        );
    }
}
```

### 7.3 Idempotency

The `findNeglectedTickets` query excludes `ESCALATED` tickets:
```sql
WHERE status = 'NEW' 
  AND created_at < NOW() - INTERVAL '20 minutes'
  AND status != 'ESCALATED'
```

---

## 8. Security Considerations

### 8.1 Current State

| Mechanism | Status | Notes |
|-----------|--------|-------|
| Header-based auth | ✅ Implemented | `X-User-Id`, `X-User-Role` |
| STOMP login header | ✅ Implemented | `login: userId` on connect |
| CORS | ⚠️ Open (`*`) | Restrict in production |
| Role validation | ✅ Implemented | Backend validates ownership |
| Kafka auth | ❌ Not configured | Add mTLS in production |

### 8.2 Ticket Ownership Validation

```java
// TicketServiceImpl.java
private void validateAgentOwnership(String agentId, SupportTicket ticket) {
    if (!agentId.equals(ticket.getAgentId())) {
        throw new RuntimeException(
            "Unauthorized: Ticket is claimed by another agent"
        );
    }
}
```

### 8.3 Production Hardening Checklist

- [ ] Restrict CORS to specific frontend origins
- [ ] Add Spring Security with JWT validation
- [ ] Configure Kafka mTLS authentication
- [ ] Add rate limiting on ticket creation endpoints
- [ ] Implement message sanitization (XSS prevention)
- [ ] Add audit log for all state transitions
- [ ] Configure Redis AUTH and TLS

---

## 9. Operational Runbook

### 9.1 Health Checks

```bash
# BPO Service Health
curl http://localhost:9007/actuator/health

# Kafka Topic Existence
kafka-topics.sh --bootstrap-server localhost:9092 \
  --list | grep -E "manual-override|bpo-sla"

# Redis Agent Presence
redis-cli SMEMBERS bpo:online_agents
```

### 9.2 Key Metrics to Monitor

| Metric | Alert Threshold | Investigation |
|--------|-----------------|---------------|
| `bpo_outbox_events.processed = false` count | > 100 | Kafka connectivity issue |
| `support_tickets.status = 'NEW'` age | > 20 min | SLA breach |
| STOMP connection count | < expected agents | WebSocket failures |
| Kafka consumer lag | > 1000 | Saga Orchestrator slow |

### 9.3 Common Issues

| Issue | Diagnosis | Resolution |
|-------|-----------|------------|
| Auto-assignment not working | Check Redis `bpo:online_agents` | Agent must have active STOMP connection |
| Messages not arriving | Verify WebSocket subscription | Check `/topic/ticket/{ticketId}` subscription |
| Refund not processing | Check Kafka consumer lag | Verify Saga Orchestrator is running |
| Queue empty for agent | Check `findNextAvailableTicketAndLock` | Ensure `FOR UPDATE SKIP LOCKED` works |
| SLA escalation failing | Check `findNeglectedTickets` query | Verify scheduled task is running |

### 9.4 Database Queries

```sql
-- Find tickets stuck in NEW for > 20 minutes
SELECT * FROM support_tickets 
WHERE status = 'NEW' 
  AND created_at < NOW() - INTERVAL '20 minutes';

-- Find agents with most active tickets
SELECT agent_id, COUNT(*) as ticket_count 
FROM support_tickets 
WHERE status IN ('ASSIGNED', 'IN_PROGRESS')
GROUP BY agent_id 
ORDER BY ticket_count ASC;

-- Find unprocessed outbox events
SELECT * FROM bpo_outbox_events 
WHERE processed = false 
ORDER BY id 
LIMIT 50;
```

---

## Appendix A: API Reference

### REST Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/bpo/tickets` | Create new ticket |
| `GET` | `/api/bpo/tickets/{ticketId}` | Get ticket by ID |
| `POST` | `/api/bpo/tickets/claim` | Agent claims next ticket |
| `POST` | `/api/bpo/tickets/{ticketId}/resolve` | Agent resolves ticket |
| `GET` | `/api/bpo/tickets/queue` | Get agent queue (paginated) |
| `GET` | `/api/bpo/tickets/me` | Get customer's tickets |
| `GET` | `/api/bpo/tickets/history` | Get agent's history |
| `GET` | `/api/bpo/tickets/{ticketId}/messages` | Get chat history |

### WebSocket Topics

| Topic | Direction | Purpose |
|-------|-----------|---------|
| `/app/chat.sendMessage` | Client → Server | Send chat message |
| `/app/chat.history/{ticketId}` | Client → Server | Request history |
| `/topic/ticket/{ticketId}` | Server → Client | Chat broadcast |
| `/queue/agent/{agentId}/tickets` | Server → Client | Auto-assignment |

---

## Appendix B: Environment Variables

```bash
# BPO Service
BPO_SERVICE_PORT=9007
BPO_SLA_THRESHOLD_MINUTES=20
BPO_REDIS_ONLINE_AGENTS_KEY=bpo:online_agents

# Database
DB_HOST=localhost
DB_PORT=5438
DB_NAME=bpo_db
DB_USER=bpo_admin
DB_PASSWORD=bpo_password

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# Kafka
KAFKA_BOOTSTRAP_SERVERS=localhost:9092

# Frontend
NEXT_PUBLIC_WS_URL=http://localhost:9007/ws-support
NEXT_PUBLIC_API_URL=http://localhost:9007
```

---

*Document generated: April 2026*  
*Orchestrix Platform - Phase 8 Handover*
