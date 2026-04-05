package interaction

import (
	"context"
	"testing"
	"time"

	"github.com/orchestrix/engagement-service/internal/domain"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

type mockInteractionRepo struct {
	mock.Mock
}

func (m *mockInteractionRepo) SaveLike(ctx context.Context, like *domain.Like) error {
	args := m.Called(ctx, like)
	return args.Error(0)
}

func (m *mockInteractionRepo) RemoveLike(ctx context.Context, productID, userID string) error {
	args := m.Called(ctx, productID, userID)
	return args.Error(0)
}

func (m *mockInteractionRepo) SaveFavorite(ctx context.Context, favorite *domain.Favorite) error {
	args := m.Called(ctx, favorite)
	return args.Error(0)
}

func (m *mockInteractionRepo) RemoveFavorite(ctx context.Context, productID, userID string) error {
	args := m.Called(ctx, productID, userID)
	return args.Error(0)
}

func (m *mockInteractionRepo) HasUserLiked(ctx context.Context, productID, userID string) (bool, error) {
	args := m.Called(ctx, productID, userID)
	return args.Bool(0), args.Error(1)
}

type mockInteractionCache struct {
	mock.Mock
}

func (m *mockInteractionCache) IncrementLike(ctx context.Context, productID string) error {
	args := m.Called(ctx, productID)
	return args.Error(0)
}

func (m *mockInteractionCache) DecrementLike(ctx context.Context, productID string) error {
	args := m.Called(ctx, productID)
	return args.Error(0)
}

func (m *mockInteractionCache) IncrementShare(ctx context.Context, productID string) error {
	args := m.Called(ctx, productID)
	return args.Error(0)
}

func (m *mockInteractionCache) GetTotalLikes(ctx context.Context, productID string) (int64, error) {
	args := m.Called(ctx, productID)
	return args.Get(0).(int64), args.Error(1)
}

func (m *mockInteractionCache) GetPendingLikeSyncs(ctx context.Context) (map[string]int64, error) {
	args := m.Called(ctx)
	return args.Get(0).(map[string]int64), args.Error(1)
}

type mockEventPublisher struct {
	mock.Mock
	PublishChan chan struct{}
}

func (m *mockEventPublisher) PublishEvent(ctx context.Context, eventType string, payload interface{}) error {
	args := m.Called(ctx, eventType, payload)
	if m.PublishChan != nil {
		select {
		case m.PublishChan <- struct{}{}:
		default:
		}
	}
	return args.Error(0)
}

func (m *mockEventPublisher) Close() error {
	args := m.Called()
	return args.Error(0)
}

func waitForPublish(t *testing.T, mockPub *mockEventPublisher) {
	if mockPub.PublishChan == nil {
		return
	}
	select {
	case <-mockPub.PublishChan:
	case <-time.After(2 * time.Second):
	}
}

func TestInteractionService_SetLike_NewLike(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	mockPub.PublishChan = make(chan struct{}, 2)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockRepo.On("HasUserLiked", ctx, productID, userID).Return(false, nil).Once()
	mockRepo.On("SaveLike", ctx, mock.AnythingOfType("*domain.Like")).Return(nil).Once()
	mockCache.On("IncrementLike", ctx, productID).Return(nil).Once()
	mockPub.On("PublishEvent", mock.Anything, "ProductLiked", mock.Anything).Return(nil).Once()

	err := svc.SetLike(ctx, productID, userID, true)

	assert.NoError(t, err)
	waitForPublish(t, mockPub)
	mockRepo.AssertExpectations(t)
	mockCache.AssertExpectations(t)
	mockPub.AssertExpectations(t)
}

func TestInteractionService_SetLike_Idempotent_AlreadyLiked(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockRepo.On("HasUserLiked", ctx, productID, userID).Return(true, nil).Once()

	err := svc.SetLike(ctx, productID, userID, true)

	assert.NoError(t, err)
	mockRepo.AssertExpectations(t)
	mockCache.AssertNotCalled(t, "IncrementLike")
	mockPub.AssertNotCalled(t, "PublishEvent")
}

func TestInteractionService_SetLike_RemoveExisting(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	mockPub.PublishChan = make(chan struct{}, 2)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockRepo.On("HasUserLiked", ctx, productID, userID).Return(true, nil).Once()
	mockRepo.On("RemoveLike", ctx, productID, userID).Return(nil).Once()
	mockCache.On("DecrementLike", ctx, productID).Return(nil).Once()
	mockPub.On("PublishEvent", mock.Anything, "ProductUnliked", mock.Anything).Return(nil).Once()

	err := svc.SetLike(ctx, productID, userID, false)

	assert.NoError(t, err)
	waitForPublish(t, mockPub)
	mockRepo.AssertExpectations(t)
	mockCache.AssertExpectations(t)
}

func TestInteractionService_SetLike_RemoveNotLiked(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockRepo.On("HasUserLiked", ctx, productID, userID).Return(false, nil).Once()

	err := svc.SetLike(ctx, productID, userID, false)

	assert.NoError(t, err)
	mockRepo.AssertExpectations(t)
	mockCache.AssertNotCalled(t, "DecrementLike")
	mockPub.AssertNotCalled(t, "PublishEvent")
}

func TestInteractionService_SetLike_DBError(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	mockPub.PublishChan = make(chan struct{}, 1)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockRepo.On("HasUserLiked", ctx, productID, userID).Return(false, nil).Once()
	mockRepo.On("SaveLike", ctx, mock.AnythingOfType("*domain.Like")).Return(assert.AnError).Once()
	mockPub.On("PublishEvent", mock.Anything, "ProductLiked", mock.Anything).Return(nil).Once()

	err := svc.SetLike(ctx, productID, userID, true)

	assert.Error(t, err)
	mockRepo.AssertExpectations(t)
	waitForPublish(t, mockPub)
}

func TestInteractionService_SetLike_CheckError(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockRepo.On("HasUserLiked", ctx, productID, userID).Return(false, assert.AnError).Once()

	err := svc.SetLike(ctx, productID, userID, true)

	assert.Error(t, err)
	mockRepo.AssertExpectations(t)
}

func TestInteractionService_SetFavorite_NewFavorite(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	mockPub.PublishChan = make(chan struct{}, 1)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockRepo.On("SaveFavorite", ctx, mock.AnythingOfType("*domain.Favorite")).Return(nil).Once()
	mockPub.On("PublishEvent", mock.Anything, "ProductFavorited", mock.Anything).Return(nil).Once()

	err := svc.SetFavorite(ctx, productID, userID, true)

	assert.NoError(t, err)
	mockRepo.AssertExpectations(t)
	waitForPublish(t, mockPub)
}

func TestInteractionService_SetFavorite_RemoveFavorite(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	mockPub.PublishChan = make(chan struct{}, 1)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockRepo.On("RemoveFavorite", ctx, productID, userID).Return(nil).Once()
	mockPub.On("PublishEvent", mock.Anything, "ProductUnfavorited", mock.Anything).Return(nil).Once()

	err := svc.SetFavorite(ctx, productID, userID, false)

	assert.NoError(t, err)
	mockRepo.AssertExpectations(t)
	waitForPublish(t, mockPub)
}

func TestInteractionService_SetFavorite_DBError(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	mockPub.PublishChan = make(chan struct{}, 1)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockRepo.On("SaveFavorite", ctx, mock.AnythingOfType("*domain.Favorite")).Return(assert.AnError).Once()
	mockPub.On("PublishEvent", mock.Anything, "ProductFavorited", mock.Anything).Return(nil).Once()

	err := svc.SetFavorite(ctx, productID, userID, true)

	assert.Error(t, err)
	mockRepo.AssertExpectations(t)
	waitForPublish(t, mockPub)
}

func TestInteractionService_GetProductStats_Anonymous(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"

	mockCache.On("GetTotalLikes", ctx, productID).Return(int64(42), nil).Once()

	likes, isLiked, err := svc.GetProductStats(ctx, productID, "")

	assert.NoError(t, err)
	assert.Equal(t, int64(42), likes)
	assert.False(t, isLiked)
	mockCache.AssertExpectations(t)
	mockRepo.AssertNotCalled(t, "HasUserLiked")
}

func TestInteractionService_GetProductStats_Authenticated_Liked(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockCache.On("GetTotalLikes", ctx, productID).Return(int64(100), nil).Once()
	mockRepo.On("HasUserLiked", ctx, productID, userID).Return(true, nil).Once()

	likes, isLiked, err := svc.GetProductStats(ctx, productID, userID)

	assert.NoError(t, err)
	assert.Equal(t, int64(100), likes)
	assert.True(t, isLiked)
	mockCache.AssertExpectations(t)
	mockRepo.AssertExpectations(t)
}

func TestInteractionService_GetProductStats_Authenticated_NotLiked(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockCache.On("GetTotalLikes", ctx, productID).Return(int64(50), nil).Once()
	mockRepo.On("HasUserLiked", ctx, productID, userID).Return(false, nil).Once()

	likes, isLiked, err := svc.GetProductStats(ctx, productID, userID)

	assert.NoError(t, err)
	assert.Equal(t, int64(50), likes)
	assert.False(t, isLiked)
	mockCache.AssertExpectations(t)
	mockRepo.AssertExpectations(t)
}

func TestInteractionService_GetProductStats_CacheError(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"

	mockCache.On("GetTotalLikes", ctx, productID).Return(int64(0), assert.AnError).Once()

	likes, _, err := svc.GetProductStats(ctx, productID, "")

	assert.NoError(t, err)
	assert.Equal(t, int64(0), likes)
}

func TestInteractionService_GetProductStats_DBError(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockCache.On("GetTotalLikes", ctx, productID).Return(int64(10), nil).Once()
	mockRepo.On("HasUserLiked", ctx, productID, userID).Return(false, assert.AnError).Once()

	likes, isLiked, err := svc.GetProductStats(ctx, productID, userID)

	assert.NoError(t, err)
	assert.Equal(t, int64(10), likes)
	assert.False(t, isLiked)
}

func TestInteractionService_GetProductStats_ZeroLikes(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"

	mockCache.On("GetTotalLikes", ctx, productID).Return(int64(0), nil).Once()

	likes, isLiked, err := svc.GetProductStats(ctx, productID, "")

	assert.NoError(t, err)
	assert.Equal(t, int64(0), likes)
	assert.False(t, isLiked)
}

func TestInteractionService_SetLike_AlreadyUnliked(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockRepo.On("HasUserLiked", ctx, productID, userID).Return(false, nil).Once()

	err := svc.SetLike(ctx, productID, userID, false)

	assert.NoError(t, err)
	mockRepo.AssertExpectations(t)
}

func TestInteractionService_SetLike_AlreadyLiked(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockRepo.On("HasUserLiked", ctx, productID, userID).Return(true, nil).Once()

	err := svc.SetLike(ctx, productID, userID, true)

	assert.NoError(t, err)
	mockRepo.AssertExpectations(t)
}

func TestInteractionService_ShareProduct_PublishError(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	mockPub.PublishChan = make(chan struct{}, 1)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockCache.On("IncrementShare", ctx, productID).Return(nil).Once()
	mockPub.On("PublishEvent", mock.Anything, "ProductShared", mock.Anything).Return(assert.AnError).Once()

	err := svc.ShareProduct(ctx, productID, userID)

	assert.NoError(t, err)
	waitForPublish(t, mockPub)
}

func TestInteractionService_SetFavorite_AlreadyExists(t *testing.T) {
	mockRepo := new(mockInteractionRepo)
	mockCache := new(mockInteractionCache)
	mockPub := new(mockEventPublisher)
	svc := NewInteractionService(mockRepo, mockCache, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"

	mockRepo.On("SaveFavorite", ctx, mock.AnythingOfType("*domain.Favorite")).Return(nil).Once()

	err := svc.SetFavorite(ctx, productID, userID, true)

	assert.NoError(t, err)
}
