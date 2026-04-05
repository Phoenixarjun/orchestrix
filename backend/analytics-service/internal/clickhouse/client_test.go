package clickhouse

import (
	"context"
	"errors"
	"testing"

	"github.com/ClickHouse/clickhouse-go/v2/lib/driver"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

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
	return m.Called(ctx, query, args).Error(0)
}

func (m *MockClickHouseDB) Ping(ctx context.Context) error {
	return m.Called(ctx).Error(0)
}

type mockBatch struct {
	mock.Mock
}

func (m *mockBatch) Append(v ...interface{}) error {
	args := m.Called(v)
	return args.Error(0)
}

func (m *mockBatch) Abort() error {
	return nil
}

func (m *mockBatch) Send() error {
	args := m.Called()
	return args.Error(0)
}

func TestInitDBCreaTablesErrors(t *testing.T) {
	tests := []struct {
		name        string
		setupMock   func(*MockClickHouseDB)
		expectedErr string
	}{
		{
			name: "Exec fails for fact_order_items",
			setupMock: func(m *MockClickHouseDB) {
				m.On("Exec", mock.Anything, mock.AnythingOfType("string"), mock.Anything).
					Return(errors.New("table creation failed")).Once()
			},
			expectedErr: "failed to create fact_order_items",
		},
		{
			name: "Exec fails for fact_saga_results",
			setupMock: func(m *MockClickHouseDB) {
				m.On("Exec", mock.Anything, mock.AnythingOfType("string"), mock.Anything).
					Return(nil).Once()
				m.On("Exec", mock.Anything, mock.AnythingOfType("string"), mock.Anything).
					Return(errors.New("saga table failed")).Once()
			},
			expectedErr: "failed to create fact_saga_results",
		},
		{
			name: "Exec fails for dim_products",
			setupMock: func(m *MockClickHouseDB) {
				m.On("Exec", mock.Anything, mock.AnythingOfType("string"), mock.Anything).
					Return(nil).Twice()
				m.On("Exec", mock.Anything, mock.AnythingOfType("string"), mock.Anything).
					Return(errors.New("products table failed")).Once()
			},
			expectedErr: "failed to create dim_products",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			mockDB := new(MockClickHouseDB)
			tt.setupMock(mockDB)

			originalDB := DB
			DB = mockDB
			defer func() { DB = originalDB }()

			err := createTables()

			assert.Error(t, err)
			assert.Contains(t, err.Error(), tt.expectedErr)
		})
	}
}

func TestCreateTablesSuccess(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	mockDB.On("Exec", mock.Anything, mock.AnythingOfType("string"), mock.Anything).Return(nil)

	originalDB := DB
	DB = mockDB
	defer func() { DB = originalDB }()

	err := createTables()

	assert.NoError(t, err)
	mockDB.AssertNumberOfCalls(t, "Exec", 3)
}

func TestSetDB(t *testing.T) {
	mockDB := new(MockClickHouseDB)

	SetDB(mockDB)

	assert.Equal(t, mockDB, DB)
}

func TestResetDB(t *testing.T) {
	mockDB := new(MockClickHouseDB)
	DB = mockDB

	ResetDB()

	assert.NotEqual(t, mockDB, DB)
}
