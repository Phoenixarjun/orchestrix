package models

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestOrderCreatedEventUnmarshal(t *testing.T) {
	tests := []struct {
		name            string
		inputJSON       string
		wantOrderID     string
		wantCustomerID  string
		wantTotalAmount float64
		wantItemsCount  int
		wantErr         bool
	}{
		{
			name:            "valid order created event",
			inputJSON:       `{"orderId":"ORD-123","customerId":"CUST-456","totalAmount":1299.99,"items":[{"productId":"PROD-001","quantity":2,"priceAtPurchase":649.99}]}`,
			wantOrderID:     "ORD-123",
			wantCustomerID:  "CUST-456",
			wantTotalAmount: 1299.99,
			wantItemsCount:  1,
			wantErr:         false,
		},
		{
			name:            "order with multiple items",
			inputJSON:       `{"orderId":"ORD-456","customerId":"CUST-789","totalAmount":2499.98,"items":[{"productId":"PROD-001","quantity":1,"priceAtPurchase":999.99},{"productId":"PROD-002","quantity":2,"priceAtPurchase":749.99}]}`,
			wantOrderID:     "ORD-456",
			wantCustomerID:  "CUST-789",
			wantTotalAmount: 2499.98,
			wantItemsCount:  2,
			wantErr:         false,
		},
		{
			name:            "order with empty items",
			inputJSON:       `{"orderId":"ORD-000","customerId":"CUST-000","totalAmount":0,"items":[]}`,
			wantOrderID:     "ORD-000",
			wantCustomerID:  "CUST-000",
			wantTotalAmount: 0,
			wantItemsCount:  0,
			wantErr:         false,
		},
		{
			name:      "invalid JSON",
			inputJSON: `{"orderId":"ORD-123","customerId":"CUST-456"`,
			wantErr:   true,
		},
		{
			name:        "missing optional fields",
			inputJSON:   `{"orderId":"ORD-123"}`,
			wantOrderID: "ORD-123",
			wantErr:     false,
		},
		{
			name:      "invalid field types",
			inputJSON: `{"orderId":"ORD-123","customerId":"CUST-456","totalAmount":"not-a-number","items":[]}`,
			wantErr:   true,
		},
		{
			name:            "negative quantity",
			inputJSON:       `{"orderId":"ORD-123","customerId":"CUST-456","totalAmount":100,"items":[{"productId":"PROD-001","quantity":-1,"priceAtPurchase":100}]}`,
			wantOrderID:     "ORD-123",
			wantCustomerID:  "CUST-456",
			wantTotalAmount: 100,
			wantItemsCount:  1,
			wantErr:         false,
		},
		{
			name:            "empty string fields",
			inputJSON:       `{"orderId":"","customerId":"","totalAmount":0,"items":[]}`,
			wantOrderID:     "",
			wantCustomerID:  "",
			wantTotalAmount: 0,
			wantItemsCount:  0,
			wantErr:         false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var event OrderCreatedEvent
			err := json.Unmarshal([]byte(tt.inputJSON), &event)

			if tt.wantErr {
				assert.Error(t, err)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, tt.wantOrderID, event.OrderID)
			assert.Equal(t, tt.wantCustomerID, event.CustomerID)
			assert.Equal(t, tt.wantTotalAmount, event.TotalAmount)
			assert.Len(t, event.Items, tt.wantItemsCount)
		})
	}
}

func TestSagaResultEventUnmarshal(t *testing.T) {
	tests := []struct {
		name        string
		inputJSON   string
		wantOrderID string
		wantStatus  string
		wantMessage string
		wantErr     bool
	}{
		{
			name:        "valid saga result - completed",
			inputJSON:   `{"orderId":"ORD-123","sagaStatus":"COMPLETED","message":"Order processed successfully"}`,
			wantOrderID: "ORD-123",
			wantStatus:  "COMPLETED",
			wantMessage: "Order processed successfully",
			wantErr:     false,
		},
		{
			name:        "valid saga result - failed",
			inputJSON:   `{"orderId":"ORD-456","sagaStatus":"FAILED","message":"Payment declined"}`,
			wantOrderID: "ORD-456",
			wantStatus:  "FAILED",
			wantMessage: "Payment declined",
			wantErr:     false,
		},
		{
			name:        "valid saga result - pending",
			inputJSON:   `{"orderId":"ORD-789","sagaStatus":"PENDING","message":"Processing"}`,
			wantOrderID: "ORD-789",
			wantStatus:  "PENDING",
			wantMessage: "Processing",
			wantErr:     false,
		},
		{
			name:      "invalid JSON",
			inputJSON: `{"orderId":"ORD-123","sagaStatus"`,
			wantErr:   true,
		},
		{
			name:        "missing optional fields",
			inputJSON:   `{"orderId":"ORD-123","sagaStatus":"COMPLETED"}`,
			wantOrderID: "ORD-123",
			wantStatus:  "COMPLETED",
			wantErr:     false,
		},
		{
			name:        "empty message",
			inputJSON:   `{"orderId":"ORD-123","sagaStatus":"COMPLETED","message":""}`,
			wantOrderID: "ORD-123",
			wantStatus:  "COMPLETED",
			wantMessage: "",
			wantErr:     false,
		},
		{
			name:        "all fields empty",
			inputJSON:   `{"orderId":"","sagaStatus":"","message":""}`,
			wantOrderID: "",
			wantStatus:  "",
			wantMessage: "",
			wantErr:     false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var event SagaResultEvent
			err := json.Unmarshal([]byte(tt.inputJSON), &event)

			if tt.wantErr {
				assert.Error(t, err)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, tt.wantOrderID, event.OrderID)
			assert.Equal(t, tt.wantStatus, event.SagaStatus)
			assert.Equal(t, tt.wantMessage, event.Message)
		})
	}
}

func TestProductEventUnmarshal(t *testing.T) {
	tests := []struct {
		name          string
		inputJSON     string
		wantEventID   string
		wantEventType string
		wantProductID string
		wantName      string
		wantBrand     string
		wantCategory  string
		wantPrice     float64
		wantErr       bool
	}{
		{
			name:          "valid product created event",
			inputJSON:     `{"eventId":"EVT-001","eventType":"PRODUCT_CREATED","timestamp":"2024-01-15T10:30:00Z","productId":"PROD-123","name":"MacBook Pro","brand":"Apple","category":"Laptops","price":2499.99}`,
			wantEventID:   "EVT-001",
			wantEventType: "PRODUCT_CREATED",
			wantProductID: "PROD-123",
			wantName:      "MacBook Pro",
			wantBrand:     "Apple",
			wantCategory:  "Laptops",
			wantPrice:     2499.99,
			wantErr:       false,
		},
		{
			name:          "valid product updated event",
			inputJSON:     `{"eventId":"EVT-002","eventType":"PRODUCT_UPDATED","timestamp":"2024-01-15T10:30:00Z","productId":"PROD-456","name":"ThinkPad X1","brand":"Lenovo","category":"Laptops","price":1599.99}`,
			wantEventID:   "EVT-002",
			wantEventType: "PRODUCT_UPDATED",
			wantProductID: "PROD-456",
			wantName:      "ThinkPad X1",
			wantBrand:     "Lenovo",
			wantCategory:  "Laptops",
			wantPrice:     1599.99,
			wantErr:       false,
		},
		{
			name:          "valid product deleted event",
			inputJSON:     `{"eventId":"EVT-003","eventType":"PRODUCT_DELETED","timestamp":"2024-01-15T10:30:00Z","productId":"PROD-789"}`,
			wantEventID:   "EVT-003",
			wantEventType: "PRODUCT_DELETED",
			wantProductID: "PROD-789",
			wantName:      "",
			wantBrand:     "",
			wantCategory:  "",
			wantPrice:     0,
			wantErr:       false,
		},
		{
			name:      "invalid JSON",
			inputJSON: `{"eventId":"EVT-001","eventType"`,
			wantErr:   true,
		},
		{
			name:          "missing optional fields",
			inputJSON:     `{"eventId":"EVT-001","eventType":"PRODUCT_CREATED","timestamp":"2024-01-15T10:30:00Z","productId":"PROD-123"}`,
			wantEventID:   "EVT-001",
			wantEventType: "PRODUCT_CREATED",
			wantProductID: "PROD-123",
			wantErr:       false,
		},
		{
			name:          "zero price - all fields present",
			inputJSON:     `{"eventId":"EVT-001","eventType":"PRODUCT_CREATED","timestamp":"2024-01-15T10:30:00Z","productId":"PROD-123","name":"Free Item","brand":"Brand","category":"Cat","price":0}`,
			wantEventID:   "EVT-001",
			wantEventType: "PRODUCT_CREATED",
			wantProductID: "PROD-123",
			wantName:      "Free Item",
			wantBrand:     "Brand",
			wantCategory:  "Cat",
			wantPrice:     0,
			wantErr:       false,
		},
		{
			name:          "negative price - all fields present",
			inputJSON:     `{"eventId":"EVT-001","eventType":"PRODUCT_CREATED","timestamp":"2024-01-15T10:30:00Z","productId":"PROD-123","name":"Item","brand":"Brand","category":"Cat","price":-100}`,
			wantEventID:   "EVT-001",
			wantEventType: "PRODUCT_CREATED",
			wantProductID: "PROD-123",
			wantName:      "Item",
			wantBrand:     "Brand",
			wantCategory:  "Cat",
			wantPrice:     -100,
			wantErr:       false,
		},
		{
			name:          "zero price",
			inputJSON:     `{"eventId":"EVT-001","eventType":"PRODUCT_CREATED","timestamp":"2024-01-15T10:30:00Z","productId":"PROD-123","name":"Free Item","brand":"Brand","category":"Cat","price":0}`,
			wantEventID:   "EVT-001",
			wantEventType: "PRODUCT_CREATED",
			wantProductID: "PROD-123",
			wantName:      "Free Item",
			wantBrand:     "Brand",
			wantCategory:  "Cat",
			wantPrice:     0,
			wantErr:       false,
		},
		{
			name:          "negative price",
			inputJSON:     `{"eventId":"EVT-001","eventType":"PRODUCT_CREATED","timestamp":"2024-01-15T10:30:00Z","productId":"PROD-123","name":"Item","brand":"Brand","category":"Cat","price":-100}`,
			wantEventID:   "EVT-001",
			wantEventType: "PRODUCT_CREATED",
			wantProductID: "PROD-123",
			wantName:      "Item",
			wantBrand:     "Brand",
			wantCategory:  "Cat",
			wantPrice:     -100,
			wantErr:       false,
		},
		{
			name:      "invalid price type",
			inputJSON: `{"eventId":"EVT-001","eventType":"PRODUCT_CREATED","timestamp":"2024-01-15T10:30:00Z","productId":"PROD-123","name":"Test","brand":"Test","category":"Test","price":"expensive"}`,
			wantErr:   true,
		},
		{
			name:          "empty strings",
			inputJSON:     `{"eventId":"","eventType":"","timestamp":"0001-01-01T00:00:00Z","productId":"","name":"","brand":"","category":"","price":0}`,
			wantEventID:   "",
			wantEventType: "",
			wantProductID: "",
			wantErr:       false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var event ProductEvent
			err := json.Unmarshal([]byte(tt.inputJSON), &event)

			if tt.wantErr {
				assert.Error(t, err)
				return
			}

			require.NoError(t, err)
			assert.Equal(t, tt.wantEventID, event.EventID)
			assert.Equal(t, tt.wantEventType, event.EventType)
			assert.Equal(t, tt.wantProductID, event.ProductID)
			assert.Equal(t, tt.wantName, event.Name)
			assert.Equal(t, tt.wantBrand, event.Brand)
			assert.Equal(t, tt.wantCategory, event.Category)
			assert.Equal(t, tt.wantPrice, event.Price)
		})
	}
}

func TestOrderCreatedEventMarshal(t *testing.T) {
	tests := []struct {
		name     string
		event    OrderCreatedEvent
		wantJSON string
	}{
		{
			name: "simple order with single item",
			event: OrderCreatedEvent{
				OrderID:     "ORD-123",
				CustomerID:  "CUST-456",
				TotalAmount: 99.99,
				Items: []OrderItemDto{
					{
						ProductID:       "PROD-001",
						Quantity:        1,
						PriceAtPurchase: 99.99,
					},
				},
			},
			wantJSON: `{"orderId":"ORD-123","customerId":"CUST-456","totalAmount":99.99,"items":[{"productId":"PROD-001","quantity":1,"priceAtPurchase":99.99}]}`,
		},
		{
			name: "order with multiple items",
			event: OrderCreatedEvent{
				OrderID:     "ORD-456",
				CustomerID:  "CUST-789",
				TotalAmount: 150.00,
				Items: []OrderItemDto{
					{ProductID: "PROD-001", Quantity: 2, PriceAtPurchase: 50.00},
					{ProductID: "PROD-002", Quantity: 1, PriceAtPurchase: 50.00},
				},
			},
			wantJSON: `{"orderId":"ORD-456","customerId":"CUST-789","totalAmount":150,"items":[{"productId":"PROD-001","quantity":2,"priceAtPurchase":50},{"productId":"PROD-002","quantity":1,"priceAtPurchase":50}]}`,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := json.Marshal(tt.event)
			require.NoError(t, err)
			assert.JSONEq(t, tt.wantJSON, string(result))
		})
	}
}

func TestSagaResultEventMarshal(t *testing.T) {
	tests := []struct {
		name     string
		event    SagaResultEvent
		wantJSON string
	}{
		{
			name: "completed saga",
			event: SagaResultEvent{
				OrderID:    "ORD-123",
				SagaStatus: "COMPLETED",
				Message:    "Success",
			},
			wantJSON: `{"orderId":"ORD-123","sagaStatus":"COMPLETED","message":"Success"}`,
		},
		{
			name: "failed saga",
			event: SagaResultEvent{
				OrderID:    "ORD-456",
				SagaStatus: "FAILED",
				Message:    "Payment failed",
			},
			wantJSON: `{"orderId":"ORD-456","sagaStatus":"FAILED","message":"Payment failed"}`,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := json.Marshal(tt.event)
			require.NoError(t, err)
			assert.JSONEq(t, tt.wantJSON, string(result))
		})
	}
}

func TestProductEventMarshal(t *testing.T) {
	testTime := time.Date(2024, 1, 15, 10, 30, 0, 0, time.UTC)

	tests := []struct {
		name     string
		event    ProductEvent
		wantJSON string
	}{
		{
			name: "product created event",
			event: ProductEvent{
				EventID:   "EVT-001",
				EventType: "PRODUCT_CREATED",
				Timestamp: testTime,
				ProductID: "PROD-123",
				Name:      "MacBook Pro",
				Brand:     "Apple",
				Category:  "Laptops",
				Price:     2499.99,
			},
			wantJSON: `{"eventId":"EVT-001","eventType":"PRODUCT_CREATED","timestamp":"2024-01-15T10:30:00Z","productId":"PROD-123","name":"MacBook Pro","brand":"Apple","category":"Laptops","price":2499.99}`,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result, err := json.Marshal(tt.event)
			require.NoError(t, err)
			assert.JSONEq(t, tt.wantJSON, string(result))
		})
	}
}
