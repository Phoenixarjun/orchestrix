package main

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

func TestHealthEndpoint(t *testing.T) {
	gin.SetMode(gin.TestMode)

	tests := []struct {
		name           string
		method         string
		path           string
		expectedStatus int
		expectedBody   string
	}{
		{
			name:           "health check returns 200 OK",
			method:         http.MethodGet,
			path:           "/health",
			expectedStatus: http.StatusOK,
			expectedBody:   `{"status":"Analytics Service is alive"}`,
		},
		{
			name:           "POST to health returns 404 (Gin default)",
			method:         http.MethodPost,
			path:           "/health",
			expectedStatus: http.StatusNotFound,
		},
		{
			name:           "health endpoint with query params",
			method:         http.MethodGet,
			path:           "/health?foo=bar",
			expectedStatus: http.StatusOK,
			expectedBody:   `{"status":"Analytics Service is alive"}`,
		},
		{
			name:           "nonexistent path returns 404",
			method:         http.MethodGet,
			path:           "/nonexistent",
			expectedStatus: http.StatusNotFound,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			router := gin.New()
			router.GET("/health", func(c *gin.Context) {
				c.JSON(http.StatusOK, gin.H{"status": "Analytics Service is alive"})
			})

			req, err := http.NewRequest(tt.method, tt.path, nil)
			assert.NoError(t, err)

			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code, "Expected status %d but got %d", tt.expectedStatus, w.Code)

			if tt.expectedBody != "" {
				assert.JSONEq(t, tt.expectedBody, w.Body.String())
			}
		})
	}
}

func TestHealthEndpointConcurrent(t *testing.T) {
	gin.SetMode(gin.TestMode)

	router := gin.New()
	router.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "Analytics Service is alive"})
	})

	done := make(chan bool, 10)

	for i := 0; i < 10; i++ {
		go func() {
			req, _ := http.NewRequest(http.MethodGet, "/health", nil)
			w := httptest.NewRecorder()
			router.ServeHTTP(w, req)

			assert.Equal(t, http.StatusOK, w.Code)
			assert.JSONEq(t, `{"status":"Analytics Service is alive"}`, w.Body.String())

			done <- true
		}()
	}

	for i := 0; i < 10; i++ {
		<-done
	}
}
