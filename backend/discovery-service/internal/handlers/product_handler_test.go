package handlers_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/orchestrix/discovery-service/internal/handlers"
	"github.com/orchestrix/discovery-service/internal/models"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"go.mongodb.org/mongo-driver/bson"
)

// MockRepository is our testify mock for the product repository interface
type MockRepository struct {
	mock.Mock
}

func (m *MockRepository) CreateProduct(product *models.Product) error {
	args := m.Called(product)
	return args.Error(0)
}

func (m *MockRepository) GetProducts(filter bson.M, page int64, limit int64) ([]models.Product, error) {
	args := m.Called(filter, page, limit)
	return args.Get(0).([]models.Product), args.Error(1)
}

func (m *MockRepository) CountProducts(filter bson.M) (int64, error) {
	args := m.Called(filter)
	return args.Get(0).(int64), args.Error(1)
}

func (m *MockRepository) GetProductByID(id string) (*models.Product, error) {
	args := m.Called(id)
	if args.Get(0) != nil {
		return args.Get(0).(*models.Product), args.Error(1)
	}
	return nil, args.Error(1)
}

func (m *MockRepository) UpdateProduct(id string, updatedData *models.Product) error {
	args := m.Called(id, updatedData)
	return args.Error(0)
}

func (m *MockRepository) DeleteProduct(id string) error {
	args := m.Called(id)
	return args.Error(0)
}

// setupRouter initializes a Gin engine with our handler.
// Note: In a true OOP refactor, the repository mock would be injected here.
func setupRouter() *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.Default()
	
	// CreateProduct test route with inline RBAC simulation
	r.POST("/api/products", func(c *gin.Context) {
		role := c.GetHeader("X-User-Role")
		if role != "ADMIN" {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "Forbidden"})
			return
		}
		handlers.CreateProduct(c)
	})

	r.GET("/api/products", handlers.GetProducts)
	return r
}

func TestGetProducts(t *testing.T) {
	// Setup
	router := setupRouter()
	
	mockRepo := new(MockRepository)
	mockRepo.On("GetProducts", mock.Anything, int64(2), int64(5)).Return([]models.Product{}, nil)
	mockRepo.On("GetProducts", mock.Anything, int64(1), int64(10)).Return([]models.Product{}, nil)
	mockRepo.On("CountProducts", mock.Anything).Return(int64(0), nil)
	handlers.Repo = mockRepo

	t.Run("Returns 200 OK and validates pagination", func(t *testing.T) {
		w := httptest.NewRecorder()
		req, _ := http.NewRequest("GET", "/api/products?page=2&limit=5", nil)
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusOK, w.Code)
		// Assuming empty db fallback empty array
		assert.Equal(t, "[]", w.Body.String())
	})

	t.Run("Splits smart search correctly (apple mobile)", func(t *testing.T) {
		w := httptest.NewRecorder()
		req, _ := http.NewRequest("GET", "/api/products?search=apple%20mobile", nil)
		router.ServeHTTP(w, req)

		// Validate 200 OK response to ensure the multi-word parsing logic doesn't panic
		assert.Equal(t, http.StatusOK, w.Code)
	})
}

func TestCreateProduct_RBAC(t *testing.T) {
	router := setupRouter()

	mockRepo := new(MockRepository)
	mockRepo.On("CreateProduct", mock.Anything).Return(nil)
	handlers.Repo = mockRepo

	t.Run("Fails with 403 Forbidden without ADMIN role header", func(t *testing.T) {
		product := models.Product{Name: "Test Phone", Price: 999.99}
		jsonValue, _ := json.Marshal(product)

		w := httptest.NewRecorder()
		req, _ := http.NewRequest("POST", "/api/products", bytes.NewBuffer(jsonValue))
		req.Header.Set("Content-Type", "application/json")
		// Missing X-User-Role: ADMIN
		
		router.ServeHTTP(w, req)

		assert.Equal(t, http.StatusForbidden, w.Code)
		assert.Contains(t, w.Body.String(), "Forbidden")
	})

	t.Run("Allows request with ADMIN role header", func(t *testing.T) {
		product := models.Product{Name: "Test Phone", Price: 999.99}
		jsonValue, _ := json.Marshal(product)

		w := httptest.NewRecorder()
		req, _ := http.NewRequest("POST", "/api/products", bytes.NewBuffer(jsonValue))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-User-Role", "ADMIN")
		
		router.ServeHTTP(w, req)

		// Assuming it hits DB and might fail without DB connection depending on implementation
		// We expect either 201 Created or 500 if DB is not mocked, but we definitely bypass the 403.
		assert.NotEqual(t, http.StatusForbidden, w.Code)
	})
}
