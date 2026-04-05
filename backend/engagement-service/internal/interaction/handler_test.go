package interaction

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/orchestrix/engagement-service/internal/mocks"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

func setupInteractionRouter(mockSvc *mocks.MockInteractionService) *gin.Engine {
	gin.SetMode(gin.TestMode)
	router := gin.New()

	handler := &interactionHandler{service: mockSvc}

	authRequired := func(c *gin.Context) {
		c.Set("userID", c.GetHeader("x-user-id"))
		c.Next()
	}

	optionalAuth := func(c *gin.Context) {
		c.Set("userID", c.GetHeader("x-user-id"))
		c.Next()
	}

	protected := router.Group("/api/v1/engagement/products").Use(authRequired)
	protected.POST("/:product_id/like", handler.SetLike)
	protected.DELETE("/:product_id/like", handler.RemoveLike)
	protected.POST("/:product_id/favorite", handler.SetFavorite)
	protected.DELETE("/:product_id/favorite", handler.RemoveFavorite)
	protected.POST("/:product_id/share", handler.ShareProduct)

	public := router.Group("/api/v1/engagement/products").Use(optionalAuth)
	public.GET("/:product_id/stats", handler.GetProductStats)

	return router
}

func TestSetLike_HappyPath(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("SetLike", mock.Anything, "prod-123", "user-456", true).Return(nil).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/products/prod-123/like", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "liked successfully")
	mockSvc.AssertExpectations(t)
}

func TestSetLike_ServiceError(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("SetLike", mock.Anything, "prod-123", "user-456", true).Return(assert.AnError).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/products/prod-123/like", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
}

func TestRemoveLike_HappyPath(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("SetLike", mock.Anything, "prod-123", "user-456", false).Return(nil).Once()

	req, _ := http.NewRequest("DELETE", "/api/v1/engagement/products/prod-123/like", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "removed successfully")
	mockSvc.AssertExpectations(t)
}

func TestRemoveLike_ServiceError(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("SetLike", mock.Anything, "prod-123", "user-456", false).Return(assert.AnError).Once()

	req, _ := http.NewRequest("DELETE", "/api/v1/engagement/products/prod-123/like", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
}

func TestSetFavorite_HappyPath(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("SetFavorite", mock.Anything, "prod-123", "user-456", true).Return(nil).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/products/prod-123/favorite", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "favorites")
	mockSvc.AssertExpectations(t)
}

func TestSetFavorite_ServiceError(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("SetFavorite", mock.Anything, "prod-123", "user-456", true).Return(assert.AnError).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/products/prod-123/favorite", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
}

func TestRemoveFavorite_HappyPath(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("SetFavorite", mock.Anything, "prod-123", "user-456", false).Return(nil).Once()

	req, _ := http.NewRequest("DELETE", "/api/v1/engagement/products/prod-123/favorite", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "removed")
	mockSvc.AssertExpectations(t)
}

func TestRemoveFavorite_ServiceError(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("SetFavorite", mock.Anything, "prod-123", "user-456", false).Return(assert.AnError).Once()

	req, _ := http.NewRequest("DELETE", "/api/v1/engagement/products/prod-123/favorite", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
}

func TestShareProduct_HappyPath(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("ShareProduct", mock.Anything, "prod-123", "user-456").Return(nil).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/products/prod-123/share", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "shared successfully")
	mockSvc.AssertExpectations(t)
}

func TestShareProduct_ServiceError(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("ShareProduct", mock.Anything, "prod-123", "user-456").Return(assert.AnError).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/products/prod-123/share", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
}

func TestGetProductStats_AnonymousUser(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("GetProductStats", mock.Anything, "prod-123", "").Return(int64(42), false, nil).Once()

	req, _ := http.NewRequest("GET", "/api/v1/engagement/products/prod-123/stats", nil)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "42")
	assert.Contains(t, w.Body.String(), "total_likes")
	mockSvc.AssertExpectations(t)
}

func TestGetProductStats_AuthenticatedUser_Liked(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("GetProductStats", mock.Anything, "prod-123", "user-456").Return(int64(100), true, nil).Once()

	req, _ := http.NewRequest("GET", "/api/v1/engagement/products/prod-123/stats", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "100")
	assert.Contains(t, w.Body.String(), "is_liked_by_user\":true")
	mockSvc.AssertExpectations(t)
}

func TestGetProductStats_AuthenticatedUser_NotLiked(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("GetProductStats", mock.Anything, "prod-123", "user-456").Return(int64(50), false, nil).Once()

	req, _ := http.NewRequest("GET", "/api/v1/engagement/products/prod-123/stats", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "50")
	assert.Contains(t, w.Body.String(), "is_liked_by_user\":false")
	mockSvc.AssertExpectations(t)
}

func TestGetProductStats_ServiceError(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("GetProductStats", mock.Anything, "prod-123", "").Return(int64(0), false, assert.AnError).Once()

	req, _ := http.NewRequest("GET", "/api/v1/engagement/products/prod-123/stats", nil)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
}

func TestSetLike_Idempotent_AlreadyLiked(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("SetLike", mock.Anything, "prod-123", "user-456", true).Return(nil).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/products/prod-123/like", nil)
	req.Header.Set("x-user-id", "user-456")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	mockSvc.AssertExpectations(t)
}

func TestGetProductStats_ZeroLikes(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("GetProductStats", mock.Anything, "prod-123", "").Return(int64(0), false, nil).Once()

	req, _ := http.NewRequest("GET", "/api/v1/engagement/products/prod-123/stats", nil)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "total_likes\":0")
	mockSvc.AssertExpectations(t)
}

func TestSetLike_MissingUserID(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("SetLike", mock.Anything, "prod-123", "", true).Return(nil).Once()

	req, _ := http.NewRequest("POST", "/api/v1/engagement/products/prod-123/like", nil)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
}

func TestGetProductStats_CacheMiss(t *testing.T) {
	mockSvc := new(mocks.MockInteractionService)
	router := setupInteractionRouter(mockSvc)

	mockSvc.On("GetProductStats", mock.Anything, "prod-123", "").Return(int64(0), false, nil).Once()

	req, _ := http.NewRequest("GET", "/api/v1/engagement/products/prod-123/stats", nil)

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "total_likes\":0")
	mockSvc.AssertExpectations(t)
}
