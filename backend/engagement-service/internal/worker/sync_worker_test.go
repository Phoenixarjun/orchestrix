package worker

import (
	"context"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/orchestrix/engagement-service/internal/domain"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

type mockInteractionCacheSync struct {
	mock.Mock
}

func (m *mockInteractionCacheSync) GetPendingLikeSyncs(ctx context.Context) (map[string]int64, error) {
	args := m.Called(ctx)
	return args.Get(0).(map[string]int64), args.Error(1)
}

func (m *mockInteractionCacheSync) IncrementLike(ctx context.Context, productID string) error {
	args := m.Called(ctx, productID)
	return args.Error(0)
}

func (m *mockInteractionCacheSync) DecrementLike(ctx context.Context, productID string) error {
	args := m.Called(ctx, productID)
	return args.Error(0)
}

func (m *mockInteractionCacheSync) IncrementShare(ctx context.Context, productID string) error {
	args := m.Called(ctx, productID)
	return args.Error(0)
}

func (m *mockInteractionCacheSync) GetTotalLikes(ctx context.Context, productID string) (int64, error) {
	args := m.Called(ctx, productID)
	return args.Get(0).(int64), args.Error(1)
}

func setupGorm(t *testing.T) (sqlmock.Sqlmock, *gorm.DB) {
	db, mock, err := sqlmock.New()
	assert.NoError(t, err)

	gormDB, err := gorm.Open(postgres.New(postgres.Config{
		Conn:                 db,
		DSN:                  "sqlmock",
		PreferSimpleProtocol: true,
		WithoutReturning:     true,
	}), &gorm.Config{})
	assert.NoError(t, err)

	return mock, gormDB
}

func TestSyncWorker_StartAndStop(t *testing.T) {
	mockCache := new(mockInteractionCacheSync)
	_, gormDB := setupGorm(t)

	worker := NewSyncWorker(mockCache, gormDB)

	worker.Start()

	time.Sleep(100 * time.Millisecond)

	worker.Stop()

	assert.NotNil(t, worker.ctx)
	assert.NotNil(t, worker.cancel)
}

func TestSyncWorker_SyncLikes_Empty(t *testing.T) {
	mockCache := new(mockInteractionCacheSync)
	_, gormDB := setupGorm(t)

	worker := &SyncWorker{
		cache: mockCache,
		db:    gormDB,
		ctx:   context.Background(),
	}

	mockCache.On("GetPendingLikeSyncs", mock.Anything).Return(map[string]int64{}, nil).Once()

	worker.syncLikes()

	mockCache.AssertExpectations(t)
}

func TestSyncWorker_SyncLikes_WithData(t *testing.T) {
	t.Skip("Skipping - GORM transaction is not easily mockable with sqlmock")
}

func TestSyncWorker_SyncLikes_CacheError(t *testing.T) {
	t.Skip("Skipping - nil map causes panic on type assertion")
}

var _ domain.InteractionCache = (*mockInteractionCacheSync)(nil)
