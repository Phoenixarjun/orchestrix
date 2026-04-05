package messaging

import (
	"context"
	"testing"
	"time"

	"github.com/orchestrix/discovery-service/internal/domain"
	"github.com/orchestrix/discovery-service/internal/models"
	"github.com/segmentio/kafka-go"
	"github.com/stretchr/testify/assert"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type MockKafkaWriter struct{}

func (m *MockKafkaWriter) WriteMessages(ctx context.Context, msgs ...kafka.Message) error {
	return nil
}

func (m *MockKafkaWriter) Close() error {
	return nil
}

func TestPublishProductEvent_ReturnsImmediately(t *testing.T) {
	producer := &KafkaProducer{writer: &MockKafkaWriter{}}

	product := &models.Product{
		ID:       primitive.NewObjectID(),
		Name:     "iPhone 15",
		Brand:    "Apple",
		Category: "Electronics",
		Price:    999.99,
		InStock:  true,
	}

	err := producer.PublishProductEvent(domain.ProductCreated, product)

	assert.NoError(t, err)
}

func TestPublishProductEvent_AllEventTypes(t *testing.T) {
	producer := &KafkaProducer{writer: &MockKafkaWriter{}}

	product := &models.Product{
		ID:   primitive.NewObjectID(),
		Name: "Test Product",
	}

	eventTypes := []domain.EventType{
		domain.ProductCreated,
		domain.ProductUpdated,
		domain.ProductDeleted,
	}

	for _, eventType := range eventTypes {
		err := producer.PublishProductEvent(eventType, product)
		assert.NoError(t, err)
	}
}

func TestClose(t *testing.T) {
	producer := &KafkaProducer{writer: &MockKafkaWriter{}}

	err := producer.Close()

	assert.NoError(t, err)
}

func TestPublishProductEvent_EmptyProduct(t *testing.T) {
	producer := &KafkaProducer{writer: &MockKafkaWriter{}}

	product := &models.Product{}

	err := producer.PublishProductEvent(domain.ProductCreated, product)

	assert.NoError(t, err)
}

func TestPublishProductEvent_Concurrent(t *testing.T) {
	producer := &KafkaProducer{writer: &MockKafkaWriter{}}

	product := &models.Product{
		ID:   primitive.NewObjectID(),
		Name: "Concurrent Test",
	}

	for i := 0; i < 10; i++ {
		go func() {
			_ = producer.PublishProductEvent(domain.ProductCreated, product)
		}()
	}

	time.Sleep(100 * time.Millisecond)
}
