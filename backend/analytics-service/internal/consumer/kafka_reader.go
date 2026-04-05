package consumer

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log"
	"time"

	"orchestrix-analytics/internal/clickhouse"
	"orchestrix-analytics/internal/models"

	"github.com/segmentio/kafka-go"
)

// KafkaReader defines the interface for Kafka message reading
type KafkaReader interface {
	ReadMessage(ctx context.Context) (kafka.Message, error)
	Close() error
}

// kafkaReader is the production implementation of KafkaReader
type kafkaReader struct {
	reader *kafka.Reader
}

var _ KafkaReader = (*kafkaReader)(nil)

func (k *kafkaReader) ReadMessage(ctx context.Context) (kafka.Message, error) {
	return k.reader.ReadMessage(ctx)
}

func (k *kafkaReader) Close() error {
	return k.reader.Close()
}

var newKafkaReader = NewKafkaReader

// NewKafkaReader creates a new Kafka reader for the given config
func NewKafkaReader(brokers []string, groupID, topic string) KafkaReader {
	return &kafkaReader{
		reader: kafka.NewReader(kafka.ReaderConfig{
			Brokers:  brokers,
			GroupID:  groupID,
			Topic:    topic,
			MinBytes: 10e3,
			MaxBytes: 10e6,
		}),
	}
}

// StartOrderConsumer starts the order events consumer
func StartOrderConsumer(brokerURL string) {
	StartOrderConsumerWithDeps(brokerURL, clickhouse.DB)
}

// StartOrderConsumerWithDeps allows injecting dependencies for testing
func StartOrderConsumerWithDeps(brokerURL string, db clickhouse.ClickHouseDB) {
	StartOrderConsumerWithDepsContext(brokerURL, db, context.Background())
}

// StartOrderConsumerWithDepsContext allows injecting dependencies and context for testing
func StartOrderConsumerWithDepsContext(brokerURL string, db clickhouse.ClickHouseDB, ctx context.Context) {
	r := newKafkaReader([]string{brokerURL}, "analytics-group-orders", "order-events")

	log.Println("🎧 Listening to Kafka: order-events")

	for {
		select {
		case <-ctx.Done():
			log.Println("Order consumer stopped")
			return
		default:
		}

		m, err := r.ReadMessage(ctx)
		if err != nil {
			if errors.Is(err, context.Canceled) || errors.Is(err, io.EOF) {
				log.Println("Order consumer shutting down gracefully...")
				break
			}
			log.Printf("Error reading message: %v", err)
			continue
		}

		var event models.OrderCreatedEvent
		if err := json.Unmarshal(m.Value, &event); err != nil {
			log.Printf("Failed to parse OrderCreatedEvent: %v", err)
			continue
		}

		// Insert into ClickHouse
		insertOrderItems(event, db)
	}
}

func insertOrderItems(event models.OrderCreatedEvent, db clickhouse.ClickHouseDB) {
	ctx := context.Background()
	batch, err := db.PrepareBatch(ctx, "INSERT INTO fact_order_items")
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

// StartSagaResultConsumer starts the saga results consumer
func StartSagaResultConsumer(brokerURL string) {
	StartSagaResultConsumerWithDeps(brokerURL, clickhouse.DB)
}

// StartSagaResultConsumerWithDeps allows injecting dependencies for testing
func StartSagaResultConsumerWithDeps(brokerURL string, db clickhouse.ClickHouseDB) {
	StartSagaResultConsumerWithDepsContext(brokerURL, db, context.Background())
}

// StartSagaResultConsumerWithDepsContext allows injecting dependencies and context for testing
func StartSagaResultConsumerWithDepsContext(brokerURL string, db clickhouse.ClickHouseDB, ctx context.Context) {
	r := newKafkaReader([]string{brokerURL}, "analytics-group-sagas", "saga-results")

	log.Println("🎧 Listening to Kafka: saga-results")

	for {
		select {
		case <-ctx.Done():
			log.Println("Saga consumer stopped")
			return
		default:
		}

		m, err := r.ReadMessage(ctx)
		if err != nil {
			if errors.Is(err, context.Canceled) || errors.Is(err, io.EOF) {
				log.Println("Saga consumer shutting down gracefully...")
				break
			}
			continue
		}

		var event models.SagaResultEvent
		if err := json.Unmarshal(m.Value, &event); err == nil {
			insertSagaResult(event, db)
		}
	}
}

func insertSagaResult(event models.SagaResultEvent, db clickhouse.ClickHouseDB) {
	ctx := context.Background()
	query := `INSERT INTO fact_saga_results (order_id, saga_status, message, resolved_at) VALUES (?, ?, ?, ?)`

	err := db.Exec(ctx, query, event.OrderID, event.SagaStatus, event.Message, time.Now().UTC())
	if err != nil {
		log.Printf("Failed to insert Saga Result: %v", err)
	} else {
		log.Printf("📈 Inserted Saga Result %s (%s) into ClickHouse", event.OrderID, event.SagaStatus)
	}
}

// StartProductConsumer starts the product events consumer
func StartProductConsumer(brokerURL string) {
	StartProductConsumerWithDeps(brokerURL, clickhouse.DB)
}

// StartProductConsumerWithDeps allows injecting dependencies for testing
func StartProductConsumerWithDeps(brokerURL string, db clickhouse.ClickHouseDB) {
	StartProductConsumerWithDepsContext(brokerURL, db, context.Background())
}

// StartProductConsumerWithDepsContext allows injecting dependencies and context for testing
func StartProductConsumerWithDepsContext(brokerURL string, db clickhouse.ClickHouseDB, ctx context.Context) {
	r := newKafkaReader([]string{brokerURL}, "analytics-group-products", "product-events")

	log.Println("🎧 Listening to Kafka: product-events")

	for {
		select {
		case <-ctx.Done():
			log.Println("Product consumer stopped")
			return
		default:
		}

		m, err := r.ReadMessage(ctx)
		if err != nil {
			if errors.Is(err, context.Canceled) || errors.Is(err, io.EOF) {
				log.Println("Product consumer shutting down gracefully...")
				break
			}
			continue
		}

		var event models.ProductEvent
		if err := json.Unmarshal(m.Value, &event); err == nil {
			// We handle CREATED and UPDATED the same way (upsert)
			if event.EventType == "PRODUCT_CREATED" || event.EventType == "PRODUCT_UPDATED" {
				upsertProduct(event, db)
			}
		}
	}
}

func upsertProduct(event models.ProductEvent, db clickhouse.ClickHouseDB) {
	ctx := context.Background()
	query := `INSERT INTO dim_products (product_id, name, brand, category, price, updated_at) VALUES (?, ?, ?, ?, ?, ?)`

	err := db.Exec(ctx, query, event.ProductID, event.Name, event.Brand, event.Category, event.Price, event.Timestamp)
	if err != nil {
		log.Printf("Failed to insert Product: %v", err)
	} else {
		log.Printf("📦 Synced Product to Analytics: %s", event.Name)
	}
}
