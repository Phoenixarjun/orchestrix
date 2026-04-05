package consumer

import (
	"context"
	"encoding/json"
	"testing"
	"time"

	"github.com/ClickHouse/clickhouse-go/v2/lib/column"
	"github.com/ClickHouse/clickhouse-go/v2/lib/driver"
	"github.com/segmentio/kafka-go"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"

	"orchestrix-analytics/internal/models"
)

type MockBatch struct {
	mock.Mock
}

func (m *MockBatch) Append(v ...interface{}) error {
	args := m.Called(v)
	return args.Error(0)
}

func (m *MockBatch) AppendStruct(v interface{}) error {
	args := m.Called(v)
	return args.Error(0)
}

func (m *MockBatch) Send() error {
	args := m.Called()
	return args.Error(0)
}

func (m *MockBatch) Abort() error {
	args := m.Called()
	return args.Error(0)
}

func (m *MockBatch) Flush() error {
	args := m.Called()
	return args.Error(0)
}

func (m *MockBatch) IsSent() bool {
	args := m.Called()
	return args.Bool(0)
}

func (m *MockBatch) Rows() int {
	args := m.Called()
	return args.Int(0)
}

func (m *MockBatch) Column(i int) driver.BatchColumn {
	args := m.Called(i)
	return args.Get(0).(driver.BatchColumn)
}

func (m *MockBatch) Columns() []column.Interface {
	args := m.Called()
	return args.Get(0).([]column.Interface)
}

func (m *MockBatch) Close() error {
	args := m.Called()
	return args.Error(0)
}

type MockBatchColumn struct {
	mock.Mock
}

func (m *MockBatchColumn) Append(v interface{}) error {
	args := m.Called(v)
	return args.Error(0)
}

func (m *MockBatchColumn) AppendRow(v interface{}) error {
	args := m.Called(v)
	return args.Error(0)
}

type MockClickHouseDB struct {
	mock.Mock
}

func (m *MockClickHouseDB) PrepareBatch(ctx context.Context, query string) (driver.Batch, error) {
	args := m.Called(ctx, query)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(driver.Batch), args.Error(1)
}

func (m *MockClickHouseDB) Exec(ctx context.Context, query string, args ...interface{}) error {
	mockArgs := m.Called(ctx, query, args)
	return mockArgs.Error(0)
}

func (m *MockClickHouseDB) Ping(ctx context.Context) error {
	args := m.Called(ctx)
	return args.Error(0)
}

type MockKafkaReader struct {
	mock.Mock
	callCount int
}

func (m *MockKafkaReader) ReadMessage(ctx context.Context) (kafka.Message, error) {
	m.callCount++
	args := m.Called(ctx)
	if args.Get(0) == nil {
		return kafka.Message{}, args.Error(1)
	}
	return args.Get(0).(kafka.Message), args.Error(1)
}

func (m *MockKafkaReader) Close() error {
	args := m.Called()
	return args.Error(0)
}

func TestStartOrderConsumerWithDeps_HappyPath(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockBatch := new(MockBatch)
	mockReader := &MockKafkaReader{}

	validEvent := models.OrderCreatedEvent{
		OrderID:     "order-123",
		CustomerID:  "customer-456",
		TotalAmount: 99.99,
		Items: []models.OrderItemDto{
			{ProductID: "prod-1", Quantity: 2, PriceAtPurchase: 29.99},
			{ProductID: "prod-2", Quantity: 1, PriceAtPurchase: 40.01},
		},
	}
	eventBytes, _ := json.Marshal(validEvent)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: eventBytes}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockDB.On("PrepareBatch", mock.Anything, "INSERT INTO fact_order_items").Return(mockBatch, nil).Once()
	mockBatch.On("Append", mock.Anything).Return(nil).Twice()
	mockBatch.On("Send").Return(nil).Once()

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartOrderConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockReader.AssertExpectations(t)
	mockDB.AssertExpectations(t)
	mockBatch.AssertExpectations(t)
}

func TestStartOrderConsumerWithDeps_MalformedJSON(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockReader := &MockKafkaReader{}

	malformedJSON := []byte(`{"bad": json"`)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: malformedJSON}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartOrderConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockDB.AssertNotCalled(t, "PrepareBatch")
	mockReader.AssertExpectations(t)
}

func TestStartOrderConsumerWithDeps_PartialItems(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockBatch := new(MockBatch)
	mockReader := &MockKafkaReader{}

	validEvent := models.OrderCreatedEvent{
		OrderID:     "order-789",
		CustomerID:  "customer-abc",
		TotalAmount: 50.00,
		Items: []models.OrderItemDto{
			{ProductID: "prod-x", Quantity: 1, PriceAtPurchase: 50.00},
		},
	}
	eventBytes, _ := json.Marshal(validEvent)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: eventBytes}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockDB.On("PrepareBatch", mock.Anything, "INSERT INTO fact_order_items").Return(mockBatch, nil).Once()
	mockBatch.On("Append", mock.Anything).Return(nil).Once()
	mockBatch.On("Send").Return(nil).Once()

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartOrderConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockDB.AssertCalled(t, "PrepareBatch", mock.Anything, "INSERT INTO fact_order_items")
	mockBatch.AssertCalled(t, "Send")
}

func TestStartSagaResultConsumerWithDeps_HappyPath(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockReader := &MockKafkaReader{}

	validEvent := models.SagaResultEvent{
		OrderID:    "order-123",
		SagaStatus: "COMPLETED",
		Message:    "Order processed successfully",
	}
	eventBytes, _ := json.Marshal(validEvent)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: eventBytes}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockDB.On("Exec", mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything).Return(nil)

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartSagaResultConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockReader.AssertExpectations(t)
	mockDB.AssertExpectations(t)
}

func TestStartSagaResultConsumerWithDeps_MalformedJSON(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockReader := &MockKafkaReader{}

	malformedJSON := []byte(`{"bad": json"`)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: malformedJSON}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartSagaResultConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockDB.AssertNotCalled(t, "Exec")
}

func TestStartSagaResultConsumerWithDeps_DifferentStatuses(t *testing.T) {
	testCases := []struct {
		status  string
		message string
	}{
		{"COMPLETED", "Success"},
		{"FAILED", "Insufficient inventory"},
		{"COMPENSATED", "Rollback completed"},
	}

	for _, tc := range testCases {
		mockDB := new(MockClickHouseDB)
		mockReader := &MockKafkaReader{}

		validEvent := models.SagaResultEvent{
			OrderID:    "order-test",
			SagaStatus: tc.status,
			Message:    tc.message,
		}
		eventBytes, _ := json.Marshal(validEvent)

		mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: eventBytes}, nil).Once()
		mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

		mockDB.On("Exec", mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything).Return(nil)

		mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
			return mockReader
		}
		originalNewKafkaReader := newKafkaReader
		newKafkaReader = mockNewKafkaReader

		ctx, cancel := context.WithCancel(context.Background())
		go func() {
			time.Sleep(50 * time.Millisecond)
			cancel()
		}()

		StartSagaResultConsumerWithDepsContext("localhost:9092", mockDB, ctx)

		mockDB.AssertCalled(t, "Exec", mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything)

		newKafkaReader = originalNewKafkaReader
	}
}

func TestStartProductConsumerWithDeps_HappyPath_CREATED(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockReader := &MockKafkaReader{}

	validEvent := models.ProductEvent{
		EventID:   "evt-1",
		EventType: "PRODUCT_CREATED",
		Timestamp: time.Now().UTC(),
		ProductID: "prod-123",
		Name:      "Test Product",
		Brand:     "Test Brand",
		Category:  "Electronics",
		Price:     99.99,
	}
	eventBytes, _ := json.Marshal(validEvent)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: eventBytes}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockDB.On("Exec", mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything).Return(nil)

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartProductConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockReader.AssertExpectations(t)
	mockDB.AssertExpectations(t)
}

func TestStartProductConsumerWithDeps_HappyPath_UPDATED(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockReader := &MockKafkaReader{}

	validEvent := models.ProductEvent{
		EventID:   "evt-2",
		EventType: "PRODUCT_UPDATED",
		Timestamp: time.Now().UTC(),
		ProductID: "prod-456",
		Name:      "Updated Product",
		Brand:     "Updated Brand",
		Category:  "Home",
		Price:     149.99,
	}
	eventBytes, _ := json.Marshal(validEvent)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: eventBytes}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockDB.On("Exec", mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything).Return(nil)

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartProductConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockReader.AssertExpectations(t)
	mockDB.AssertExpectations(t)
}

func TestStartProductConsumerWithDeps_IgnoredEventType(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockReader := &MockKafkaReader{}

	validEvent := models.ProductEvent{
		EventID:   "evt-3",
		EventType: "PRODUCT_DELETED",
		Timestamp: time.Now().UTC(),
		ProductID: "prod-789",
		Name:      "Deleted Product",
		Brand:     "Brand",
		Category:  "Cat",
		Price:     10.00,
	}
	eventBytes, _ := json.Marshal(validEvent)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: eventBytes}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartProductConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockDB.AssertNotCalled(t, "Exec")
}

func TestStartProductConsumerWithDeps_MalformedJSON(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockReader := &MockKafkaReader{}

	malformedJSON := []byte(`{"bad": json"`)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: malformedJSON}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartProductConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockDB.AssertNotCalled(t, "Exec")
}

func TestStartOrderConsumerWithDeps_PrepareBatchError(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockReader := &MockKafkaReader{}

	validEvent := models.OrderCreatedEvent{
		OrderID:     "order-err",
		CustomerID:  "customer-err",
		TotalAmount: 10.00,
		Items:       []models.OrderItemDto{{ProductID: "p1", Quantity: 1, PriceAtPurchase: 10.00}},
	}
	eventBytes, _ := json.Marshal(validEvent)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: eventBytes}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockDB.On("PrepareBatch", mock.Anything, "INSERT INTO fact_order_items").Return(nil, assert.AnError).Once()

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartOrderConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockDB.AssertCalled(t, "PrepareBatch", mock.Anything, "INSERT INTO fact_order_items")
}

func TestStartOrderConsumerWithDeps_AppendError(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockBatch := new(MockBatch)
	mockReader := &MockKafkaReader{}

	validEvent := models.OrderCreatedEvent{
		OrderID:     "order-append-err",
		CustomerID:  "customer-append-err",
		TotalAmount: 20.00,
		Items:       []models.OrderItemDto{{ProductID: "p2", Quantity: 1, PriceAtPurchase: 20.00}},
	}
	eventBytes, _ := json.Marshal(validEvent)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: eventBytes}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockDB.On("PrepareBatch", mock.Anything, "INSERT INTO fact_order_items").Return(mockBatch, nil).Once()
	mockBatch.On("Append", mock.Anything).Return(assert.AnError).Once()
	mockBatch.On("Send").Return(nil).Once()

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartOrderConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockBatch.AssertCalled(t, "Append", mock.Anything)
}

func TestStartOrderConsumerWithDeps_SendError(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockBatch := new(MockBatch)
	mockReader := &MockKafkaReader{}

	validEvent := models.OrderCreatedEvent{
		OrderID:     "order-send-err",
		CustomerID:  "customer-send-err",
		TotalAmount: 30.00,
		Items:       []models.OrderItemDto{{ProductID: "p3", Quantity: 1, PriceAtPurchase: 30.00}},
	}
	eventBytes, _ := json.Marshal(validEvent)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: eventBytes}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockDB.On("PrepareBatch", mock.Anything, "INSERT INTO fact_order_items").Return(mockBatch, nil).Once()
	mockBatch.On("Append", mock.Anything).Return(nil).Once()
	mockBatch.On("Send").Return(assert.AnError).Once()

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartOrderConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockBatch.AssertCalled(t, "Send")
}

func TestStartSagaResultConsumerWithDeps_ExecError(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockReader := &MockKafkaReader{}

	validEvent := models.SagaResultEvent{
		OrderID:    "order-exec-err",
		SagaStatus: "FAILED",
		Message:    "Error occurred",
	}
	eventBytes, _ := json.Marshal(validEvent)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: eventBytes}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockDB.On("Exec", mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything).Return(assert.AnError)

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartSagaResultConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockDB.AssertCalled(t, "Exec", mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything)
}

func TestStartProductConsumerWithDeps_ExecError(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockReader := &MockKafkaReader{}

	validEvent := models.ProductEvent{
		EventID:   "evt-exec-err",
		EventType: "PRODUCT_CREATED",
		Timestamp: time.Now().UTC(),
		ProductID: "prod-err",
		Name:      "Error Product",
		Brand:     "Brand",
		Category:  "Cat",
		Price:     50.00,
	}
	eventBytes, _ := json.Marshal(validEvent)

	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{Value: eventBytes}, nil).Once()
	mockReader.On("ReadMessage", mock.Anything).Return(kafka.Message{}, context.Canceled).Once()

	mockDB.On("Exec", mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything).Return(assert.AnError)

	mockNewKafkaReader := func(brokers []string, groupID, topic string) KafkaReader {
		return mockReader
	}
	originalNewKafkaReader := newKafkaReader
	newKafkaReader = mockNewKafkaReader
	defer func() { newKafkaReader = originalNewKafkaReader }()

	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(50 * time.Millisecond)
		cancel()
	}()

	StartProductConsumerWithDepsContext("localhost:9092", mockDB, ctx)

	mockDB.AssertCalled(t, "Exec", mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything, mock.Anything)
}

func TestKafkaReaderImplementsInterface(t *testing.T) {
	var _ KafkaReader = (*kafkaReader)(nil)
}

func TestNewKafkaReader(t *testing.T) {
	reader := NewKafkaReader([]string{"localhost:9092"}, "test-group", "test-topic")

	if reader == nil {
		t.Error("Expected non-nil KafkaReader")
	}
}
