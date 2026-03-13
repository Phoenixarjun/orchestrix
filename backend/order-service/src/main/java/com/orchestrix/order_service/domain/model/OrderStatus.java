package com.orchestrix.order_service.domain.model;

public enum OrderStatus {
    // --- Phase 1: Intake ---
    CREATED,              // The exact moment they click Checkout. Saved to DB, but unverified.

    // --- Phase 2: Saga Orchestration (The "Doing" States) ---
    PENDING_INVENTORY,    // Orchestrator asked Inventory Service to lock the items.
    INVENTORY_RESERVED,   // Success: Inventory locked. (We need this state to know we are safe to charge the card).
    INVENTORY_FAILED,     // Failure: Out of stock. (Triggers immediate cancellation).

    PENDING_PAYMENT,      // Orchestrator asked Payment Service to hit Stripe.
    PAYMENT_FAILED,       // Failure: Card declined. (Triggers Orchestrator to release the locked inventory).

    // --- Phase 3: Fulfillment (Post-Saga) ---
    CONFIRMED,            // Success: Inventory locked AND Payment secured. The warehouse can now see this order.
    PREPARING_SHIPMENT,   // Warehouse worker is putting the PS5 in a box.
    SHIPPED,              // Handed to FedEx/UPS. Tracking number generated.
    DELIVERED,            // Customer received it. (This is the true "Completed" state).

    // --- Phase 4: Resolution & Governance (The BPO Path) ---
    CANCELLED,            // Terminal state for failed Sagas or user cancellations.
    RETURN_REQUESTED,     // Customer wants to send it back.
    REFUNDED              // Customer Support clicked "Refund" in the Admin UI.
}