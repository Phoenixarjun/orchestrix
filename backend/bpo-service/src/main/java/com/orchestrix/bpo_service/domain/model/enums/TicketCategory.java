package com.orchestrix.bpo_service.domain.model.enums;

public enum TicketCategory {
    ORDER_ISSUE,
    PAYMENT_ISSUE,
    PRODUCT_INQUIRY,
    REFUND_REQUEST,
    SHIPPING_ISSUE,
    OTHER,
    // Legacy values preserved for backward compatibility
    PRODUCT_QUERY,
    SHIPPING_DELAY,
    TECHNICAL_ISSUE,
    ORDER_INQUIRY, BILLING, FRAUD_INVESTIGATION
}