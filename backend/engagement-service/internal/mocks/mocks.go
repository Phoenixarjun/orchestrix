package mocks

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/orchestrix/engagement-service/internal/domain"
	"github.com/stretchr/testify/mock"
)

type MockCommentService struct {
	mock.Mock
}

func (m *MockCommentService) AddComment(ctx context.Context, productID, userID, content string, parentID *uuid.UUID) (*domain.Comment, error) {
	args := m.Called(ctx, productID, userID, content, parentID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Comment), args.Error(1)
}

func (m *MockCommentService) GetProductComments(ctx context.Context, productID string, limit int, cursor *time.Time) ([]domain.Comment, error) {
	args := m.Called(ctx, productID, limit, cursor)
	return args.Get(0).([]domain.Comment), args.Error(1)
}

func (m *MockCommentService) GetThread(ctx context.Context, parentID uuid.UUID, limit int, cursor *time.Time) ([]domain.Comment, error) {
	args := m.Called(ctx, parentID, limit, cursor)
	return args.Get(0).([]domain.Comment), args.Error(1)
}

func (m *MockCommentService) DeleteComment(ctx context.Context, commentID uuid.UUID, requesterID, requesterRole string) error {
	args := m.Called(ctx, commentID, requesterID, requesterRole)
	return args.Error(0)
}

func (m *MockCommentService) UpvoteComment(ctx context.Context, commentID uuid.UUID, userID string) error {
	args := m.Called(ctx, commentID, userID)
	return args.Error(0)
}

func (m *MockCommentService) ReportComment(ctx context.Context, commentID uuid.UUID, userID, message string) error {
	args := m.Called(ctx, commentID, userID, message)
	return args.Error(0)
}

func (m *MockCommentService) Shutdown(ctx context.Context) error {
	args := m.Called(ctx)
	return args.Error(0)
}

type MockInteractionService struct {
	mock.Mock
}

func (m *MockInteractionService) SetLike(ctx context.Context, productID, userID string, state bool) error {
	args := m.Called(ctx, productID, userID, state)
	return args.Error(0)
}

func (m *MockInteractionService) SetFavorite(ctx context.Context, productID, userID string, state bool) error {
	args := m.Called(ctx, productID, userID, state)
	return args.Error(0)
}

func (m *MockInteractionService) ShareProduct(ctx context.Context, productID, userID string) error {
	args := m.Called(ctx, productID, userID)
	return args.Error(0)
}

func (m *MockInteractionService) GetProductStats(ctx context.Context, productID string, userID string) (int64, bool, error) {
	args := m.Called(ctx, productID, userID)
	return args.Get(0).(int64), args.Get(1).(bool), args.Error(2)
}

type MockCommentRepository struct {
	mock.Mock
}

func (m *MockCommentRepository) Create(ctx context.Context, comment *domain.Comment) error {
	args := m.Called(ctx, comment)
	return args.Error(0)
}

func (m *MockCommentRepository) FindByID(ctx context.Context, id uuid.UUID) (*domain.Comment, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Comment), args.Error(1)
}

func (m *MockCommentRepository) GetTopLevelByProduct(ctx context.Context, productID string, page domain.CursorPagination) ([]domain.Comment, error) {
	args := m.Called(ctx, productID, page)
	return args.Get(0).([]domain.Comment), args.Error(1)
}

func (m *MockCommentRepository) GetRepliesByParent(ctx context.Context, parentID uuid.UUID, page domain.CursorPagination) ([]domain.Comment, error) {
	args := m.Called(ctx, parentID, page)
	return args.Get(0).([]domain.Comment), args.Error(1)
}

func (m *MockCommentRepository) IncrementReplyCount(ctx context.Context, parentID uuid.UUID) error {
	args := m.Called(ctx, parentID)
	return args.Error(0)
}

func (m *MockCommentRepository) SoftDelete(ctx context.Context, id uuid.UUID, obfContent string) error {
	args := m.Called(ctx, id, obfContent)
	return args.Error(0)
}

func (m *MockCommentRepository) SaveUpvote(ctx context.Context, upvote *domain.CommentUpvote) error {
	args := m.Called(ctx, upvote)
	return args.Error(0)
}

func (m *MockCommentRepository) IncrementUpvoteCount(ctx context.Context, commentID uuid.UUID) error {
	args := m.Called(ctx, commentID)
	return args.Error(0)
}

func (m *MockCommentRepository) SaveReport(ctx context.Context, report *domain.CommentReport) error {
	args := m.Called(ctx, report)
	return args.Error(0)
}

func (m *MockCommentRepository) FindExistingReport(ctx context.Context, commentID uuid.UUID, userID string) (*domain.CommentReport, error) {
	args := m.Called(ctx, commentID, userID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.CommentReport), args.Error(1)
}

type MockInteractionRepository struct {
	mock.Mock
}

func (m *MockInteractionRepository) SaveLike(ctx context.Context, like *domain.Like) error {
	args := m.Called(ctx, like)
	return args.Error(0)
}

func (m *MockInteractionRepository) RemoveLike(ctx context.Context, productID, userID string) error {
	args := m.Called(ctx, productID, userID)
	return args.Error(0)
}

func (m *MockInteractionRepository) SaveFavorite(ctx context.Context, favorite *domain.Favorite) error {
	args := m.Called(ctx, favorite)
	return args.Error(0)
}

func (m *MockInteractionRepository) RemoveFavorite(ctx context.Context, productID, userID string) error {
	args := m.Called(ctx, productID, userID)
	return args.Error(0)
}

func (m *MockInteractionRepository) HasUserLiked(ctx context.Context, productID, userID string) (bool, error) {
	args := m.Called(ctx, productID, userID)
	return args.Get(0).(bool), args.Error(1)
}

type MockInteractionCache struct {
	mock.Mock
}

func (m *MockInteractionCache) IncrementLike(ctx context.Context, productID string) error {
	args := m.Called(ctx, productID)
	return args.Error(0)
}

func (m *MockInteractionCache) DecrementLike(ctx context.Context, productID string) error {
	args := m.Called(ctx, productID)
	return args.Error(0)
}

func (m *MockInteractionCache) IncrementShare(ctx context.Context, productID string) error {
	args := m.Called(ctx, productID)
	return args.Error(0)
}

func (m *MockInteractionCache) GetTotalLikes(ctx context.Context, productID string) (int64, error) {
	args := m.Called(ctx, productID)
	return args.Get(0).(int64), args.Error(1)
}

func (m *MockInteractionCache) GetPendingLikeSyncs(ctx context.Context) (map[string]int64, error) {
	args := m.Called(ctx)
	return args.Get(0).(map[string]int64), args.Error(1)
}

type MockEventPublisher struct {
	mock.Mock
	PublishedEvents []MockPublishedEvent
	PublishChan     chan struct{}
}

type MockPublishedEvent struct {
	EventType string
	Payload   interface{}
}

func (m *MockEventPublisher) PublishEvent(ctx context.Context, eventType string, payload interface{}) error {
	args := m.Called(ctx, eventType, payload)
	m.PublishedEvents = append(m.PublishedEvents, MockPublishedEvent{
		EventType: eventType,
		Payload:   payload,
	})
	if m.PublishChan != nil {
		select {
		case m.PublishChan <- struct{}{}:
		default:
		}
	}
	return args.Error(0)
}

func (m *MockEventPublisher) Close() error {
	args := m.Called()
	return args.Error(0)
}
