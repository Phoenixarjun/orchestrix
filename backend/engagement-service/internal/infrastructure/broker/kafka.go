package broker

import (
	"context"
	"encoding/json"
	"log"
	"time"

	"github.com/orchestrix/engagement-service/internal/config"
	"github.com/segmentio/kafka-go"
)

const (
	EngagementTopic = "engagement-events"
)

type EventPublisher interface {
	PublishEvent(ctx context.Context, eventType string, payload interface{}) error
	Close() error
}

type kafkaPublisher struct {
	writer *kafka.Writer
}

// NewKafkaPublisher initializes the Redpanda/Kafka producer
func NewKafkaPublisher(cfg *config.Config) EventPublisher {
	writer := &kafka.Writer{
		Addr:         kafka.TCP(cfg.KafkaBrokers),
		Topic:        EngagementTopic,
		Balancer:     &kafka.LeastBytes{}, // FAANG standard for even partition distribution
		RequiredAcks: kafka.RequireOne,    // Fast writes, good reliability
	}

	log.Println("✅ Successfully connected to Redpanda (Kafka) Publisher!")
	return &kafkaPublisher{writer: writer}
}

// PublishEvent serializes the payload to JSON and fires it into the message queue
func (k *kafkaPublisher) PublishEvent(ctx context.Context, eventType string, payload interface{}) error {
	
	// Standardized CloudEvent-style envelope
	event := map[string]interface{}{
		"event_type": eventType,
		"timestamp":  time.Now(), 
		"payload":    payload,
	}

	bytes, err := json.Marshal(event)
	if err != nil {
		return err
	}

	msg := kafka.Message{
		Key:   []byte(eventType), // Partition by event type
		Value: bytes,
	}

	// Fire and forget (or handle error)
	err = k.writer.WriteMessages(ctx, msg)
	if err != nil {
		log.Printf("ERROR: Failed to publish Kafka event [%s]: %v", eventType, err)
	}
	
	return err
}

func (k *kafkaPublisher) Close() error {
	return k.writer.Close()
}