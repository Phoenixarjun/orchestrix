package models

import "time"

// Matches Saga Orchestrator: OrderCreatedEvent
type OrderCreatedEvent struct {
	OrderID     string         `json:"orderId"`
	CustomerID  string         `json:"customerId"`
	TotalAmount float64        `json:"totalAmount"`
	Items       []OrderItemDto `json:"items"`
}

type OrderItemDto struct {
	ProductID       string  `json:"productId"`
	Quantity        int32   `json:"quantity"`
	PriceAtPurchase float64 `json:"priceAtPurchase"`
}

// Matches Saga Orchestrator: SagaResultEvent
type SagaResultEvent struct {
	OrderID    string `json:"orderId"`
	SagaStatus string `json:"sagaStatus"`
	Message    string `json:"message"`
}

// Matches Discovery Service: ProductEvent
type ProductEvent struct {
	EventID   string    `json:"eventId"`
	EventType string    `json:"eventType"`
	Timestamp time.Time `json:"timestamp"`
	ProductID string    `json:"productId"`
	Name      string    `json:"name"`
	Brand     string    `json:"brand"`
	Category  string    `json:"category"`
	Price     float64   `json:"price"`
}
