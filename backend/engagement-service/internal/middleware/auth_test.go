package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

func init() {
	gin.SetMode(gin.TestMode)
}

func TestRequireAuth_MissingHeader(t *testing.T) {
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodGet, "/", nil)

	handler := RequireAuth()
	handler(c)

	assert.Equal(t, http.StatusUnauthorized, w.Code)
	assert.True(t, c.IsAborted())
}

func TestRequireAuth_InvalidHeader(t *testing.T) {
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodGet, "/", nil)
	c.Request.Header.Set("X-User-Id", "") // Empty but present

	handler := RequireAuth()
	handler(c)

	assert.Equal(t, http.StatusUnauthorized, w.Code)
	assert.True(t, c.IsAborted())
}

func TestRequireAuth_ValidHeader(t *testing.T) {
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodGet, "/", nil)
	c.Request.Header.Set("X-User-Id", "user-123")
	c.Request.Header.Set("X-User-Role", "ADMIN")

	handler := RequireAuth()
	handler(c)

	userID, exists := c.Get("userID")
	assert.True(t, exists)
	assert.Equal(t, "user-123", userID)

	userRole, exists := c.Get("userRole")
	assert.True(t, exists)
	assert.Equal(t, "ADMIN", userRole)

	assert.False(t, c.IsAborted())
	assert.Equal(t, http.StatusOK, w.Code)
}

func TestOptionalAuth_MissingHeader(t *testing.T) {
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodGet, "/", nil)

	handler := OptionalAuth()
	handler(c)

	_, exists := c.Get("userID")
	assert.False(t, exists)
	assert.False(t, c.IsAborted())
}

func TestOptionalAuth_ValidHeader(t *testing.T) {
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodGet, "/", nil)
	c.Request.Header.Set("X-User-Id", "user-456")
	c.Request.Header.Set("X-User-Role", "USER")

	handler := OptionalAuth()
	handler(c)

	userID, exists := c.Get("userID")
	assert.True(t, exists)
	assert.Equal(t, "user-456", userID)

	userRole, exists := c.Get("userRole")
	assert.True(t, exists)
	assert.Equal(t, "USER", userRole)

	assert.False(t, c.IsAborted())
}

func TestOptionalAuth_EmptyHeader(t *testing.T) {
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodGet, "/", nil)
	c.Request.Header.Set("X-User-Id", "") // Empty string

	handler := OptionalAuth()
	handler(c)

	_, exists := c.Get("userID")
	assert.False(t, exists)
	assert.False(t, c.IsAborted())
}
