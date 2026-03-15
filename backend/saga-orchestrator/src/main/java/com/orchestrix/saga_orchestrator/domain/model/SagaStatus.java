package com.orchestrix.saga_orchestrator.domain.model;

public enum SagaStatus {
    // --- The Forward Execution (Happy Path) ---
    STARTED,                 // Event received, Saga initialized.
    
    PENDING_INVENTORY,       // Command sent to reserve inventory. Waiting for ACK.
    INVENTORY_RESERVED,      // CHECKPOINT: Inventory successfully locked. Safe to proceed to payment.
    
    PENDING_PAYMENT,         // Command sent to process payment. Waiting for Stripe.
    PAYMENT_PROCESSED,       // CHECKPOINT: Payment successful. 
    
    COMPLETED,               // Terminal State: Saga finished successfully. Order can be shipped.

    // --- The Backward Execution (Rollback Path) ---
    INVENTORY_RESERVATION_FAILED, // Terminal State: Out of stock. No compensation needed, just cancel order.
    
    PAYMENT_FAILED,               // Trigger State: Card declined. We MUST release inventory now.
    COMPENSATING_INVENTORY,       // Command sent to release inventory. Waiting for ACK.
    COMPENSATED,                  // Terminal State: Rollback successful. Order is safely cancelled.

    // --- The "Nightmare" Scenario (FAANG Grade Resilience) ---
    COMPENSATION_FAILED,          // Terminal State: We tried to release the inventory, but the Inventory Service is dead. 
                                  // This triggers a Dead Letter Queue (DLQ) alert for human engineering intervention.
    
    TIMEOUT                       // Terminal State: A service took too long to respond (e.g., Stripe is down).
}