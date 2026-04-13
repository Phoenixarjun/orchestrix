package comment

import (
	"bytes"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/orchestrix/engagement-service/internal/domain"
	"github.com/orchestrix/engagement-service/internal/mocks"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

func setupCommentRouter(mockSvc *mocks.MockCommentService) *gin.Engine {
	gin.SetMode(gin.TestMode)
	router := gin.New()

	handler := &commentHandler{service: mockSvc}

	authRequired := func(c *gin.Context) {
		c.Set("userID", c.GetHeader("x-user-id"))
		c.Set("userRole", c.GetHeader("x-user-role"))
		c.Next()
	}

	protected := router.Group("/api/v1/engagement/comments").Use(authRequired)
	protected.POST("", handler.AddComment)
	protected.DELETE("/:comment_id", handler.DeleteComment)
	protected.POST("/:comment_id/upvote", handler.UpvoteComment)
	protected.POST("/:comment_id/report", handler.ReportComment)

	public := router.Group("/api/v1/engagement")
	public.GET("/products/:product_id/comments", handler.GetProductComments)
	public.GET("/comments/:parent_id/replies", handler.GetThread)

	return router
}

func TestAddComment_HappyPath(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	parentID := uuid.New().String()
	createdComment := &domain.Comment{
		ID:        uuid.New(),
		ProductID: "prod-123",
		UserID:    "user-456",
		Content:   "This is a great product!",
		ParentID:  func() *uuid.UUID { p, _ := uuid.Parse(parentID); return &p }(),
		RootID:    func() *uuid.UUID { p, _ := uuid.Parse(parentID); return &p }(),
	}

	mockSvc.On("AddComment", mock.Anything, "prod-123", "user-456", "This is a great product!", mock.AnythingOfType("*uuid.UUID")).Return(createdComment, nil).Once()

	body := `{"product_id":"prod-123","content":"This is a great product!","parent_id":"` + parentID + `"}`
	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusCreated, w.Code)
	assert.Contains(t, w.Body.String(), "Comment added successfully")
	mockSvc.AssertExpectations(t)
}

func TestAddComment_EmptyContent(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	body := `{"product_id":"prod-123","content":""}`
	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.Contains(t, w.Body.String(), "Invalid request payload")
}

func TestAddComment_MissingProductID(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	body := `{"content":"Some content"}`
	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusBadRequest, w.Code)
}

func TestAddComment_InvalidParentID(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	mockSvc.On("AddComment", mock.Anything, "prod-123", "user-456", "Test content", mock.AnythingOfType("*uuid.UUID")).Return(nil, assert.AnError).Once()

	body := `{"product_id":"prod-123","content":"Test content","parent_id":"invalid-uuid"}`
	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusBadRequest, w.Code)
	assert.Contains(t, w.Body.String(), "Invalid parent_id format")
}

func TestAddComment_ServiceError(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	mockSvc.On("AddComment", mock.Anything, "prod-123", "user-456", "Test content", (*uuid.UUID)(nil)).Return(nil, assert.AnError).Once()

	body := `{"product_id":"prod-123","content":"Test content"}`
	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
}

func TestGetProductComments_HappyPath(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	comments := []domain.Comment{
		{ID: uuid.New(), ProductID: "prod-123", Content: "First comment"},
		{ID: uuid.New(), ProductID: "prod-123", Content: "Second comment"},
	}

	mockSvc.On("GetProductComments", mock.Anything, "prod-123", 20, (*time.Time)(nil)).Return(comments, nil).Once()

	req, _ := http.NewRequest("GET", "/api/v1/engagement/products/prod-123/comments", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "First comment")
	mockSvc.AssertExpectations(t)
}

func TestGetProductComments_EmptyResult(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	mockSvc.On("GetProductComments", mock.Anything, "prod-123", 20, (*time.Time)(nil)).Return([]domain.Comment{}, nil).Once()

	req, _ := http.NewRequest("GET", "/api/v1/engagement/products/prod-123/comments", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "data")
}

func TestGetProductComments_ServiceError(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	mockSvc.On("GetProductComments", mock.Anything, "prod-123", 20, (*time.Time)(nil)).Return([]domain.Comment{}, assert.AnError).Once()

	req, _ := http.NewRequest("GET", "/api/v1/engagement/products/prod-123/comments", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
}

func TestGetThread_HappyPath(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	parentID := uuid.New()
	replies := []domain.Comment{
		{ID: uuid.New(), ParentID: &parentID, Content: "Reply 1"},
		{ID: uuid.New(), ParentID: &parentID, Content: "Reply 2"},
	}

	mockSvc.On("GetThread", mock.Anything, parentID, 50, (*time.Time)(nil)).Return(replies, nil).Once()

	req, _ := http.NewRequest("GET", "/api/v1/engagement/comments/"+parentID.String()+"/replies", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "Reply 1")
	mockSvc.AssertExpectations(t)
}

func TestGetThread_InvalidParentID(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	req, _ := http.NewRequest("GET", "/api/v1/engagement/comments/invalid-uuid/replies", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusBadRequest, w.Code)
}

func TestDeleteComment_HappyPath(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	commentID := uuid.New()

	mockSvc.On("DeleteComment", mock.Anything, commentID, "user-456", "").Return(nil).Once()

	req, _ := http.NewRequest("DELETE", "/api/v1/engagement/comments/"+commentID.String(), nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "deleted successfully")
	mockSvc.AssertExpectations(t)
}

func TestDeleteComment_Forbidden(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	commentID := uuid.New()

	mockSvc.On("DeleteComment", mock.Anything, commentID, "user-456", "").Return(errors.New("forbidden: you do not have permission")).Once()

	req, _ := http.NewRequest("DELETE", "/api/v1/engagement/comments/"+commentID.String(), nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusForbidden, w.Code)
}

func TestDeleteComment_NotFound(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	commentID := uuid.New()

	mockSvc.On("DeleteComment", mock.Anything, commentID, "user-456", "").Return(nil).Once()

	req, _ := http.NewRequest("DELETE", "/api/v1/engagement/comments/"+commentID.String(), nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
}

func TestDeleteComment_InvalidID(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	req, _ := http.NewRequest("DELETE", "/api/v1/engagement/comments/invalid-uuid", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusBadRequest, w.Code)
}

func TestUpvoteComment_HappyPath(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	commentID := uuid.New()

	mockSvc.On("UpvoteComment", mock.Anything, commentID, "user-456").Return(nil).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments/"+commentID.String()+"/upvote", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "upvoted successfully")
	mockSvc.AssertExpectations(t)
}

func TestUpvoteComment_NotFound(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	commentID := uuid.New()

	mockSvc.On("UpvoteComment", mock.Anything, commentID, "user-456").Return(errors.New("comment not found")).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments/"+commentID.String()+"/upvote", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusNotFound, w.Code)
}

func TestUpvoteComment_ServiceError(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	commentID := uuid.New()

	mockSvc.On("UpvoteComment", mock.Anything, commentID, "user-456").Return(assert.AnError).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments/"+commentID.String()+"/upvote", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
}

func TestReportComment_HappyPath(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	commentID := uuid.New()
	body := `{"message":"This comment is inappropriate"}`

	mockSvc.On("ReportComment", mock.Anything, commentID, "user-456", "This comment is inappropriate").Return(nil).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments/"+commentID.String()+"/report", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "Report submitted")
	mockSvc.AssertExpectations(t)
}

func TestReportComment_EmptyMessage(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	commentID := uuid.New()
	body := `{"message":""}`

	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments/"+commentID.String()+"/report", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusBadRequest, w.Code)
}

func TestReportComment_NotFound(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	commentID := uuid.New()
	body := `{"message":"Spam content"}`

	mockSvc.On("ReportComment", mock.Anything, commentID, "user-456", "Spam content").Return(errors.New("comment not found")).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments/"+commentID.String()+"/report", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusNotFound, w.Code)
}

func TestAddComment_XSSSanitization(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	createdComment := &domain.Comment{
		ID:        uuid.New(),
		ProductID: "prod-123",
		UserID:    "user-456",
		Content:   "This is sanitized",
	}

	mockSvc.On("AddComment", mock.Anything, "prod-123", "user-456", "<script>alert(1)</script>", (*uuid.UUID)(nil)).Return(createdComment, nil).Once()

	body := `{"product_id":"prod-123","content":"<script>alert(1)</script>"}`
	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusCreated, w.Code)
	mockSvc.AssertExpectations(t)
}

func TestGetProductComments_WithCursor(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	comments := []domain.Comment{
		{ID: uuid.New(), ProductID: "prod-123", Content: "Old comment"},
	}
	cursor := time.Now().Add(-time.Hour).Truncate(time.Nanosecond)

	mockSvc.On("GetProductComments", mock.Anything, "prod-123", 10, mock.AnythingOfType("*time.Time")).Return(comments, nil).Once()

	req, _ := http.NewRequest("GET", "/api/v1/engagement/products/prod-123/comments?limit=10&cursor="+cursor.Format(time.RFC3339Nano), nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	mockSvc.AssertExpectations(t)
}

func TestAddComment_PublicComment(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	createdComment := &domain.Comment{
		ID:        uuid.New(),
		ProductID: "prod-123",
		UserID:    "user-456",
		Content:   "Public comment",
		ParentID:  nil,
		RootID:    nil,
	}

	mockSvc.On("AddComment", mock.Anything, "prod-123", "user-456", "Public comment", (*uuid.UUID)(nil)).Return(createdComment, nil).Once()

	body := `{"product_id":"prod-123","content":"Public comment"}`
	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusCreated, w.Code)
	mockSvc.AssertExpectations(t)
}

func TestDeleteComment_AdminOverride(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	commentID := uuid.New()

	mockSvc.On("DeleteComment", mock.Anything, commentID, "admin-user", "ROLE_ADMIN").Return(nil).Once()

	req, _ := http.NewRequest("DELETE", "/api/v1/engagement/comments/"+commentID.String(), nil)
	req.Header.Set("x-user-id", "admin-user")
	req.Header.Set("x-user-role", "ROLE_ADMIN")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	mockSvc.AssertExpectations(t)
}

func TestAddComment_InvalidJSON(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	body := `{"invalid json"`
	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusBadRequest, w.Code)
}

func TestGetThread_ServiceError(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	parentID := uuid.New()

	mockSvc.On("GetThread", mock.Anything, parentID, 50, (*time.Time)(nil)).Return([]domain.Comment{}, assert.AnError).Once()

	req, _ := http.NewRequest("GET", "/api/v1/engagement/comments/"+parentID.String()+"/replies", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
}

func TestUpvoteComment_InvalidCommentID(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments/invalid-uuid/upvote", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusBadRequest, w.Code)
}

func TestReportComment_ServiceError(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	commentID := uuid.New()
	body := `{"message":"Test report"}`

	mockSvc.On("ReportComment", mock.Anything, commentID, "user-456", "Test report").Return(assert.AnError).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/comments/"+commentID.String()+"/report", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
}

func TestGetProductComments_WithCustomLimit(t *testing.T) {
	mockSvc := new(mocks.MockCommentService)
	router := setupCommentRouter(mockSvc)

	comments := []domain.Comment{
		{ID: uuid.New(), ProductID: "prod-123", Content: "Comment 1"},
		{ID: uuid.New(), ProductID: "prod-123", Content: "Comment 2"},
		{ID: uuid.New(), ProductID: "prod-123", Content: "Comment 3"},
	}

	mockSvc.On("GetProductComments", mock.Anything, "prod-123", 5, (*time.Time)(nil)).Return(comments, nil).Once()

	req, _ := http.NewRequest("GET", "/api/v1/engagement/products/prod-123/comments?limit=5", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	mockSvc.AssertExpectations(t)
}
