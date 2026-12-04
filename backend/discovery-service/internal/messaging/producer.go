package messaging

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/orchestrix/discovery-service/internal/domain"
	"github.com/orchestrix/discovery-service/internal/models"
	"github.com/segmentio/kafka-go"
)

type KafkaWriterInterface interface {
	WriteMessages(ctx context.Context, msgs ...kafka.Message) error
	Close() error
}

type realKafkaWriter struct {
	writer *kafka.Writer
}

func (r *realKafkaWriter) WriteMessages(ctx context.Context, msgs ...kafka.Message) error {
	return r.writer.WriteMessages(ctx, msgs...)
}

func (r *realKafkaWriter) Close() error {
	return r.writer.Close()
}

type KafkaProducer struct {
	writer KafkaWriterInterface
}

// NewKafkaProducer initializes the connection to Redpanda/Kafka
func NewKafkaProducer(brokerURL string, topic string) *KafkaProducer {
	w := &kafka.Writer{
		Addr:                   kafka.TCP(brokerURL),
		Topic:                  topic,
		Balancer:               &kafka.LeastBytes{},
		RequiredAcks:           kafka.RequireAll,
		MaxAttempts:            10,
		WriteTimeout:           10 * time.Second,
		ReadTimeout:            10 * time.Second,
		AllowAutoTopicCreation: false,
	}

	return &KafkaProducer{writer: &realKafkaWriter{writer: w}}
}

// PublishProductEvent converts the event to JSON and sends it asynchronously
func (p *KafkaProducer) PublishProductEvent(eventType domain.EventType, product *models.Product) error {
	// 1. Construct the event with a unique EventID for Consumer-side Idempotency (Deduplication)
	event := domain.ProductEvent{
		EventID:   uuid.New().String(),
		EventType: eventType,
		Timestamp: time.Now().UTC(),

		ProductID:   product.ID.Hex(),
		Name:        product.Name,
		Description: product.Description,
		Brand:       product.Brand,
		Category:    product.Category,
		Price:       product.Price,
		InStock:     product.InStock,
		ImageUrl:    product.ImageURL,
	}

	// 2. Convert to JSON bytes
	eventBytes, err := json.Marshal(event)
	if err != nil {
		return fmt.Errorf("failed to marshal product event: %w", err)
	}

	// 3. Send it to Kafka in the background so we don't block the HTTP request
	go func() {
		// We use a context with a timeout so this goroutine doesn't live forever if Kafka dies
		ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()

		err := p.writer.WriteMessages(ctx,
			kafka.Message{
				Key:   []byte(product.ID.Hex()), // Key ensures events for the same product go to the same partition (Order guarantee)
				Value: eventBytes,
			},
		)

		if err != nil {
			log.Printf("⚠️ Failed to publish %s event to Kafka: %v\n", eventType, err)
		} else {
			log.Printf("✅ Successfully published %s event for Product: %s\n", eventType, product.Name)
		}
	}()

	return nil
}

// Close cleans up the connection when the app shuts down
func (p *KafkaProducer) Close() error {
	return p.writer.Close()
}
