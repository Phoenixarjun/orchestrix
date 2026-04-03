package consumer

import (
	"context"
	"encoding/json"
	"log"
	"time"

	"orchestrix-analytics/internal/clickhouse"
	"orchestrix-analytics/internal/models"

	"github.com/segmentio/kafka-go"
)

func StartOrderConsumer(brokerURL string) {
	r := kafka.NewReader(kafka.ReaderConfig{
		Brokers: []string{brokerURL},
		GroupID: "analytics-group-orders",
		Topic:   "order-events",
	})

	log.Println("🎧 Listening to Kafka: order-events")

	for {
		m, err := r.ReadMessage(context.Background())
		if err != nil {
			log.Printf("Error reading message: %v", err)
			continue
		}

		var event models.OrderCreatedEvent
		if err := json.Unmarshal(m.Value, &event); err != nil {
			log.Printf("Failed to parse OrderCreatedEvent: %v", err)
			continue
		}

		// Insert into ClickHouse
		insertOrderItems(event)
	}
}

func insertOrderItems(event models.OrderCreatedEvent) {
	ctx := context.Background()
	batch, err := clickhouse.Conn.PrepareBatch(ctx, "INSERT INTO fact_order_items")
	if err != nil {
		log.Printf("Failed to prepare batch: %v", err)
		return
	}

	now := time.Now().UTC()
	for _, item := range event.Items {
		err := batch.Append(
			event.OrderID,
			event.CustomerID,
			item.ProductID,
			item.Quantity,
			item.PriceAtPurchase,
			event.TotalAmount,
			now,
		)
		if err != nil {
			log.Printf("Failed to append to batch: %v", err)
		}
	}

	if err := batch.Send(); err != nil {
		log.Printf("Failed to send batch to ClickHouse: %v", err)
	} else {
		log.Printf("📊 Inserted Order %s into ClickHouse", event.OrderID)
	}
}

func StartSagaResultConsumer(brokerURL string) {
	r := kafka.NewReader(kafka.ReaderConfig{
		Brokers: []string{brokerURL},
		GroupID: "analytics-group-sagas",
		Topic:   "saga-results",
	})

	log.Println("🎧 Listening to Kafka: saga-results")

	for {
		m, err := r.ReadMessage(context.Background())
		if err != nil {
			continue
		}

		var event models.SagaResultEvent
		if err := json.Unmarshal(m.Value, &event); err == nil {
			insertSagaResult(event)
		}
	}
}

func insertSagaResult(event models.SagaResultEvent) {
	ctx := context.Background()
	query := `INSERT INTO fact_saga_results (order_id, saga_status, message, resolved_at) VALUES (?, ?, ?, ?)`

	err := clickhouse.Conn.Exec(ctx, query, event.OrderID, event.SagaStatus, event.Message, time.Now().UTC())
	if err != nil {
		log.Printf("Failed to insert Saga Result: %v", err)
	} else {
		log.Printf("📈 Inserted Saga Result %s (%s) into ClickHouse", event.OrderID, event.SagaStatus)
	}
}

func StartProductConsumer(brokerURL string) {
	r := kafka.NewReader(kafka.ReaderConfig{
		Brokers: []string{brokerURL},
		GroupID: "analytics-group-products",
		Topic:   "product-events",
	})

	log.Println("🎧 Listening to Kafka: product-events")

	for {
		m, err := r.ReadMessage(context.Background())
		if err != nil {
			continue
		}

		var event models.ProductEvent
		if err := json.Unmarshal(m.Value, &event); err == nil {
			// We handle CREATED and UPDATED the same way (upsert)
			if event.EventType == "PRODUCT_CREATED" || event.EventType == "PRODUCT_UPDATED" {
				upsertProduct(event)
			}
		}
	}
}

func upsertProduct(event models.ProductEvent) {
	ctx := context.Background()
	query := `INSERT INTO dim_products (product_id, name, brand, category, price, updated_at) VALUES (?, ?, ?, ?, ?, ?)`

	err := clickhouse.Conn.Exec(ctx, query, event.ProductID, event.Name, event.Brand, event.Category, event.Price, event.Timestamp)
	if err != nil {
		log.Printf("Failed to insert Product: %v", err)
	} else {
		log.Printf("📦 Synced Product to Analytics: %s", event.Name)
	}
}
