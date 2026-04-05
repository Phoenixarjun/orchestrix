package comment

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/orchestrix/engagement-service/internal/domain"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

type mockRepo struct {
	mock.Mock
}

func (m *mockRepo) Create(ctx context.Context, comment *domain.Comment) error {
	args := m.Called(ctx, comment)
	return args.Error(0)
}

func (m *mockRepo) FindByID(ctx context.Context, id uuid.UUID) (*domain.Comment, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.Comment), args.Error(1)
}

func (m *mockRepo) GetTopLevelByProduct(ctx context.Context, productID string, page domain.CursorPagination) ([]domain.Comment, error) {
	args := m.Called(ctx, productID, page)
	return args.Get(0).([]domain.Comment), args.Error(1)
}

func (m *mockRepo) GetRepliesByParent(ctx context.Context, parentID uuid.UUID, page domain.CursorPagination) ([]domain.Comment, error) {
	args := m.Called(ctx, parentID, page)
	return args.Get(0).([]domain.Comment), args.Error(1)
}

func (m *mockRepo) IncrementReplyCount(ctx context.Context, parentID uuid.UUID) error {
	args := m.Called(ctx, parentID)
	return args.Error(0)
}

func (m *mockRepo) SoftDelete(ctx context.Context, id uuid.UUID, obfContent string) error {
	args := m.Called(ctx, id, obfContent)
	return args.Error(0)
}

func (m *mockRepo) SaveUpvote(ctx context.Context, upvote *domain.CommentUpvote) error {
	args := m.Called(ctx, upvote)
	return args.Error(0)
}

func (m *mockRepo) IncrementUpvoteCount(ctx context.Context, commentID uuid.UUID) error {
	args := m.Called(ctx, commentID)
	return args.Error(0)
}

func (m *mockRepo) SaveReport(ctx context.Context, report *domain.CommentReport) error {
	args := m.Called(ctx, report)
	return args.Error(0)
}

func (m *mockRepo) FindExistingReport(ctx context.Context, commentID uuid.UUID, userID string) (*domain.CommentReport, error) {
	args := m.Called(ctx, commentID, userID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*domain.CommentReport), args.Error(1)
}

type mockPublisher struct {
	mock.Mock
	PublishChan chan struct{}
}

func (m *mockPublisher) PublishEvent(ctx context.Context, eventType string, payload interface{}) error {
	args := m.Called(ctx, eventType, payload)
	if m.PublishChan != nil {
		select {
		case m.PublishChan <- struct{}{}:
		default:
		}
	}
	return args.Error(0)
}

func (m *mockPublisher) Close() error {
	args := m.Called()
	return args.Error(0)
}

func waitForPublish(t *testing.T, mockPub *mockPublisher) {
	if mockPub.PublishChan == nil {
		return
	}
	select {
	case <-mockPub.PublishChan:
	case <-time.After(2 * time.Second):
	}
}

func TestCommentService_AddComment_RootComment(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	mockPub.PublishChan = make(chan struct{}, 1)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"
	content := "This is a root comment"

	mockRepo.On("Create", ctx, mock.AnythingOfType("*domain.Comment")).Return(nil).Once()
	mockPub.On("PublishEvent", mock.Anything, "CommentCreated", mock.Anything).Return(nil).Once()

	comment, err := svc.AddComment(ctx, productID, userID, content, nil)

	assert.NoError(t, err)
	assert.NotNil(t, comment)
	assert.Equal(t, productID, comment.ProductID)
	assert.Equal(t, userID, comment.UserID)
	assert.Equal(t, content, comment.Content)
	assert.Nil(t, comment.ParentID)
	mockRepo.AssertExpectations(t)
	waitForPublish(t, mockPub)
}

func TestCommentService_AddComment_ReplyToRoot(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	mockPub.PublishChan = make(chan struct{}, 1)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"
	content := "This is a reply"
	parentID := uuid.New()

	parentComment := &domain.Comment{
		ID:        parentID,
		ProductID: productID,
		RootID:    nil,
	}

	mockRepo.On("FindByID", ctx, parentID).Return(parentComment, nil).Once()
	mockRepo.On("Create", ctx, mock.AnythingOfType("*domain.Comment")).Return(nil).Once()
	mockRepo.On("IncrementReplyCount", ctx, parentID).Return(nil).Once()
	mockPub.On("PublishEvent", mock.Anything, "CommentCreated", mock.Anything).Return(nil).Once()

	comment, err := svc.AddComment(ctx, productID, userID, content, &parentID)

	assert.NoError(t, err)
	assert.NotNil(t, comment)
	assert.NotNil(t, comment.ParentID)
	assert.Equal(t, parentID, *comment.ParentID)
	assert.NotNil(t, comment.RootID)
	mockRepo.AssertExpectations(t)
	waitForPublish(t, mockPub)
}

func TestCommentService_AddComment_ReplyToReply(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	mockPub.PublishChan = make(chan struct{}, 1)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	productID := "prod-123"
	userID := "user-456"
	content := "This is a nested reply"
	parentID := uuid.New()
	rootID := uuid.New()

	parentComment := &domain.Comment{
		ID:        parentID,
		ProductID: productID,
		RootID:    &rootID,
	}

	mockRepo.On("FindByID", ctx, parentID).Return(parentComment, nil).Once()
	mockRepo.On("Create", ctx, mock.AnythingOfType("*domain.Comment")).Return(nil).Once()
	mockRepo.On("IncrementReplyCount", ctx, parentID).Return(nil).Once()
	mockPub.On("PublishEvent", mock.Anything, "CommentCreated", mock.Anything).Return(nil).Once()

	comment, err := svc.AddComment(ctx, productID, userID, content, &parentID)

	assert.NoError(t, err)
	assert.NotNil(t, comment)
	assert.NotNil(t, comment.RootID)
	assert.Equal(t, rootID, *comment.RootID)
	mockRepo.AssertExpectations(t)
	waitForPublish(t, mockPub)
}

func TestCommentService_AddComment_ParentNotFound(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	parentID := uuid.New()

	mockRepo.On("FindByID", ctx, parentID).Return(nil, nil).Once()

	comment, err := svc.AddComment(ctx, "prod-123", "user-456", "content", &parentID)

	assert.Error(t, err)
	assert.Nil(t, comment)
	assert.Contains(t, err.Error(), "parent comment does not exist")
}

func TestCommentService_AddComment_EmptyContent(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()

	comment, err := svc.AddComment(ctx, "prod-123", "user-456", "", nil)

	assert.Error(t, err)
	assert.Nil(t, comment)
	assert.Contains(t, err.Error(), "cannot be empty")
}

func TestCommentService_DeleteComment_Owner(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	mockPub.PublishChan = make(chan struct{}, 1)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()
	requesterID := "user-456"
	requesterRole := "USER"

	comment := &domain.Comment{
		ID:        commentID,
		ProductID: "prod-123",
		UserID:    requesterID,
	}

	mockRepo.On("FindByID", ctx, commentID).Return(comment, nil).Once()
	mockRepo.On("SoftDelete", ctx, commentID, "[This comment has been deleted]").Return(nil).Once()
	mockPub.On("PublishEvent", mock.Anything, "CommentDeleted", mock.Anything).Return(nil).Once()

	err := svc.DeleteComment(ctx, commentID, requesterID, requesterRole)

	assert.NoError(t, err)
	mockRepo.AssertExpectations(t)
	waitForPublish(t, mockPub)
}

func TestCommentService_DeleteComment_Admin(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	mockPub.PublishChan = make(chan struct{}, 1)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()
	requesterID := "admin-user"
	requesterRole := "ADMIN"

	comment := &domain.Comment{
		ID:        commentID,
		ProductID: "prod-123",
		UserID:    "other-user",
	}

	mockRepo.On("FindByID", ctx, commentID).Return(comment, nil).Once()
	mockRepo.On("SoftDelete", ctx, commentID, "[This comment has been removed by a moderator]").Return(nil).Once()
	mockPub.On("PublishEvent", mock.Anything, "CommentDeleted", mock.Anything).Return(nil).Once()

	err := svc.DeleteComment(ctx, commentID, requesterID, requesterRole)

	assert.NoError(t, err)
	mockRepo.AssertExpectations(t)
	waitForPublish(t, mockPub)
}

func TestCommentService_DeleteComment_Forbidden(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()
	requesterID := "user-456"
	requesterRole := "USER"

	comment := &domain.Comment{
		ID:        commentID,
		ProductID: "prod-123",
		UserID:    "other-user",
	}

	mockRepo.On("FindByID", ctx, commentID).Return(comment, nil).Once()

	err := svc.DeleteComment(ctx, commentID, requesterID, requesterRole)

	assert.Error(t, err)
	assert.Contains(t, err.Error(), "forbidden")
}

func TestCommentService_DeleteComment_NotFound(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()

	mockRepo.On("FindByID", ctx, commentID).Return(nil, nil).Once()

	err := svc.DeleteComment(ctx, commentID, "user-456", "USER")

	assert.Error(t, err)
	assert.Contains(t, err.Error(), "not found")
}

func TestCommentService_UpvoteComment_NewUpvote(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	mockPub.PublishChan = make(chan struct{}, 1)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()
	userID := "user-456"

	comment := &domain.Comment{
		ID:     commentID,
		UserID: "author",
	}

	mockRepo.On("FindByID", ctx, commentID).Return(comment, nil).Once()
	mockRepo.On("SaveUpvote", ctx, mock.AnythingOfType("*domain.CommentUpvote")).Return(nil).Once()
	mockRepo.On("IncrementUpvoteCount", ctx, commentID).Return(nil).Once()
	mockPub.On("PublishEvent", mock.Anything, "CommentUpvoted", mock.Anything).Return(nil).Once()

	err := svc.UpvoteComment(ctx, commentID, userID)

	assert.NoError(t, err)
	mockRepo.AssertExpectations(t)
	waitForPublish(t, mockPub)
}

func TestCommentService_UpvoteComment_Idempotency(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()
	userID := "user-456"

	comment := &domain.Comment{
		ID:     commentID,
		UserID: "author",
	}

	mockRepo.On("FindByID", ctx, commentID).Return(comment, nil).Once()
	mockRepo.On("SaveUpvote", ctx, mock.AnythingOfType("*domain.CommentUpvote")).Return(errors.New("duplicate key value")).Once()

	err := svc.UpvoteComment(ctx, commentID, userID)

	assert.NoError(t, err)
	mockRepo.AssertExpectations(t)
}

func TestCommentService_UpvoteComment_NotFound(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()

	mockRepo.On("FindByID", ctx, commentID).Return(nil, nil).Once()

	err := svc.UpvoteComment(ctx, commentID, "user-456")

	assert.Error(t, err)
	assert.Contains(t, err.Error(), "comment not found")
	mockRepo.AssertExpectations(t)
}

func TestCommentService_ReportComment_NewReport(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	mockPub.PublishChan = make(chan struct{}, 1)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()
	userID := "user-456"
	message := "This is spam"

	comment := &domain.Comment{
		ID:     commentID,
		UserID: "author",
	}

	mockRepo.On("FindByID", ctx, commentID).Return(comment, nil).Once()
	mockRepo.On("FindExistingReport", ctx, commentID, userID).Return(nil, nil).Once()
	mockRepo.On("SaveReport", ctx, mock.AnythingOfType("*domain.CommentReport")).Return(nil).Once()
	mockPub.On("PublishEvent", mock.Anything, "CommentReported", mock.Anything).Return(nil).Once()

	err := svc.ReportComment(ctx, commentID, userID, message)

	assert.NoError(t, err)
	mockRepo.AssertExpectations(t)
	waitForPublish(t, mockPub)
}

func TestCommentService_ReportComment_Duplicate(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()
	userID := "user-456"
	message := "This is spam"

	existingReport := &domain.CommentReport{
		ID:            uuid.New(),
		CommentID:     commentID,
		UserID:        userID,
		ReportMessage: "Previous report",
	}

	mockRepo.On("FindByID", ctx, commentID).Return(&domain.Comment{ID: commentID}, nil).Once()
	mockRepo.On("FindExistingReport", ctx, commentID, userID).Return(existingReport, nil).Once()

	err := svc.ReportComment(ctx, commentID, userID, message)

	assert.Error(t, err)
	assert.Contains(t, err.Error(), "conflict")
	mockRepo.AssertExpectations(t)
}

func TestCommentService_ReportComment_NotFound(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()

	mockRepo.On("FindByID", ctx, commentID).Return(nil, nil).Once()

	err := svc.ReportComment(ctx, commentID, "user-456", "Report message")

	assert.Error(t, err)
	assert.Contains(t, err.Error(), "comment not found")
	mockRepo.AssertExpectations(t)
}

func TestCommentService_ReportComment_EmptyMessage(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()

	err := svc.ReportComment(ctx, commentID, "user-456", "   ")

	assert.Error(t, err)
	assert.Contains(t, err.Error(), "cannot be empty")
	mockRepo.AssertExpectations(t)
}

func TestCommentService_GetProductComments(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	productID := "prod-123"

	comments := []domain.Comment{
		{ID: uuid.New(), ProductID: productID, Content: "Comment 1"},
		{ID: uuid.New(), ProductID: productID, Content: "Comment 2"},
	}

	mockRepo.On("GetTopLevelByProduct", ctx, productID, mock.AnythingOfType("domain.CursorPagination")).Return(comments, nil).Once()

	result, err := svc.GetProductComments(ctx, productID, 20, nil)

	assert.NoError(t, err)
	assert.Len(t, result, 2)
	mockRepo.AssertExpectations(t)
}

func TestCommentService_GetProductComments_Empty(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	productID := "prod-123"

	mockRepo.On("GetTopLevelByProduct", ctx, productID, mock.AnythingOfType("domain.CursorPagination")).Return([]domain.Comment{}, nil).Once()

	result, err := svc.GetProductComments(ctx, productID, 20, nil)

	assert.NoError(t, err)
	assert.Empty(t, result)
	mockRepo.AssertExpectations(t)
}

func TestCommentService_GetThread(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	parentID := uuid.New()

	replies := []domain.Comment{
		{ID: uuid.New(), ParentID: &parentID, Content: "Reply 1"},
		{ID: uuid.New(), ParentID: &parentID, Content: "Reply 2"},
	}

	mockRepo.On("GetRepliesByParent", ctx, parentID, mock.AnythingOfType("domain.CursorPagination")).Return(replies, nil).Once()

	result, err := svc.GetThread(ctx, parentID, 50, nil)

	assert.NoError(t, err)
	assert.Len(t, result, 2)
	mockRepo.AssertExpectations(t)
}

func TestCommentService_Shutdown_Graceful(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx, cancel := context.WithTimeout(context.Background(), 100*time.Millisecond)
	defer cancel()

	err := svc.Shutdown(ctx)

	assert.NoError(t, err)
}

func TestCommentService_DeleteComment_RBAC_AdminRole(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	mockPub.PublishChan = make(chan struct{}, 1)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()
	requesterID := "admin-user"
	requesterRole := "ADMIN"

	comment := &domain.Comment{
		ID:        commentID,
		ProductID: "prod-123",
		UserID:    "other-user",
	}

	mockRepo.On("FindByID", ctx, commentID).Return(comment, nil).Once()
	mockRepo.On("SoftDelete", ctx, commentID, "[This comment has been removed by a moderator]").Return(nil).Once()
	mockPub.On("PublishEvent", mock.Anything, "CommentDeleted", mock.Anything).Return(nil).Once()

	err := svc.DeleteComment(ctx, commentID, requesterID, requesterRole)

	assert.NoError(t, err)
	mockRepo.AssertExpectations(t)
	waitForPublish(t, mockPub)
}

func TestCommentService_AddComment_DBError(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()

	mockRepo.On("Create", ctx, mock.AnythingOfType("*domain.Comment")).Return(assert.AnError).Once()

	result, err := svc.AddComment(ctx, "prod-123", "user-456", "content", nil)

	assert.Error(t, err)
	assert.Nil(t, result)
	mockRepo.AssertExpectations(t)
}

func TestCommentService_UpvoteComment_DBError(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()

	comment := &domain.Comment{ID: commentID, UserID: "author"}
	mockRepo.On("FindByID", ctx, commentID).Return(comment, nil).Once()
	mockRepo.On("SaveUpvote", ctx, mock.AnythingOfType("*domain.CommentUpvote")).Return(assert.AnError).Once()

	err := svc.UpvoteComment(ctx, commentID, "user-456")

	assert.Error(t, err)
	mockRepo.AssertExpectations(t)
}

func TestCommentService_ReportComment_DBError(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	commentID := uuid.New()

	mockRepo.On("FindByID", ctx, commentID).Return(&domain.Comment{ID: commentID}, nil).Once()
	mockRepo.On("FindExistingReport", ctx, commentID, "user-456").Return(nil, nil).Once()
	mockRepo.On("SaveReport", ctx, mock.AnythingOfType("*domain.CommentReport")).Return(assert.AnError).Once()

	err := svc.ReportComment(ctx, commentID, "user-456", "Report message")

	assert.Error(t, err)
	mockRepo.AssertExpectations(t)
}

func TestCommentService_GetProductComments_DefaultLimit(t *testing.T) {
	mockRepo := new(mockRepo)
	mockPub := new(mockPublisher)
	svc := NewCommentService(mockRepo, mockPub)

	ctx := context.Background()
	productID := "prod-123"

	comments := []domain.Comment{{ID: uuid.New()}}

	mockRepo.On("GetTopLevelByProduct", ctx, productID, mock.MatchedBy(func(p domain.CursorPagination) bool {
		return p.Limit == 20
	})).Return(comments, nil).Once()

	result, err := svc.GetProductComments(ctx, productID, 0, nil)

	assert.NoError(t, err)
	assert.Len(t, result, 1)
	mockRepo.AssertExpectations(t)
}
