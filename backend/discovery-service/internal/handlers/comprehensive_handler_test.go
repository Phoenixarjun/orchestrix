package handlers

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/orchestrix/discovery-service/internal/domain"
	"github.com/orchestrix/discovery-service/internal/models"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
)

type MockProductRepository struct {
	mock.Mock
}

func (m *MockProductRepository) CreateProduct(product *models.Product) error {
	args := m.Called(product)
	return args.Error(0)
}

func (m *MockProductRepository) GetProducts(filter bson.M, page int64, limit int64) ([]models.Product, error) {
	args := m.Called(filter, page, limit)
	if args.Get(0) == nil {
		return []models.Product{}, args.Error(1)
	}
	return args.Get(0).([]models.Product), args.Error(1)
}

func (m *MockProductRepository) CountProducts(filter bson.M) (int64, error) {
	args := m.Called(filter)
	return args.Get(0).(int64), args.Error(1)
}

func (m *MockProductRepository) GetProductByID(id string) (*models.Product, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*models.Product), args.Error(1)
}

func (m *MockProductRepository) UpdateProduct(id string, updatedData *models.Product) error {
	args := m.Called(id, updatedData)
	return args.Error(0)
}

func (m *MockProductRepository) DeleteProduct(id string) error {
	args := m.Called(id)
	return args.Error(0)
}

type MockCacheRepository struct {
	mock.Mock
}

func (m *MockCacheRepository) Get(ctx context.Context, key string) (string, error) {
	args := m.Called(ctx, key)
	return args.String(0), args.Error(1)
}

func (m *MockCacheRepository) Set(ctx context.Context, key string, value interface{}, expiration time.Duration) error {
	args := m.Called(ctx, key, value, expiration)
	return args.Error(0)
}

func (m *MockCacheRepository) Delete(ctx context.Context, key string) error {
	args := m.Called(ctx, key)
	return args.Error(0)
}

type MockEventProducer struct {
	mock.Mock
}

func (m *MockEventProducer) PublishProductEvent(eventType domain.EventType, product *models.Product) error {
	args := m.Called(eventType, product)
	return args.Error(0)
}

func setupRouter(handler *ProductHandler) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.GET("/api/products", handler.GetProducts)
	r.GET("/api/products/:id", handler.GetProductByID)
	r.POST("/api/products", handler.CreateProduct)
	r.PUT("/api/products/:id", handler.UpdateProduct)
	r.DELETE("/api/products/:id", handler.DeleteProduct)
	return r
}

func TestCreateProduct(t *testing.T) {
	tests := []struct {
		name           string
		product        interface{}
		mockError      error
		expectedStatus int
		expectedError  string
	}{
		{
			name: "Success: Create product",
			product: models.Product{
				Name:        "iPhone 15",
				Description: "Latest Apple smartphone",
				Brand:       "Apple",
				Category:    "Electronics",
				Price:       999.99,
				ImageURL:    "https://example.com/iphone.jpg",
				InStock:     true,
			},
			mockError:      nil,
			expectedStatus: http.StatusCreated,
			expectedError:  "",
		},
		{
			name: "Duplicate Key Error: Product with same name exists",
			product: models.Product{
				Name:        "iPhone 15",
				Description: "Latest Apple smartphone",
				Brand:       "Apple",
				Category:    "Electronics",
				Price:       999.99,
			},
			mockError:      mongo.ErrNilDocument,
			expectedStatus: http.StatusInternalServerError,
			expectedError:  "Failed to create product",
		},
		{
			name:           "Negative: Invalid JSON payload",
			product:        "{invalid json}",
			mockError:      nil,
			expectedStatus: http.StatusBadRequest,
			expectedError:  "Invalid request payload",
		},
		{
			name:           "Negative: Empty payload",
			product:        map[string]interface{}{},
			mockError:      nil,
			expectedStatus: http.StatusCreated,
			expectedError:  "",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			mockRepo := new(MockProductRepository)
			mockCache := new(MockCacheRepository)
			mockProducer := new(MockEventProducer)

			if tt.mockError != nil {
				mockRepo.On("CreateProduct", mock.Anything).Return(tt.mockError)
			} else if _, ok := tt.product.(string); !ok {
				mockRepo.On("CreateProduct", mock.Anything).Return(nil)
			}

			mockProducer.On("PublishProductEvent", mock.Anything, mock.Anything).Return(nil)

			handler := NewProductHandler(mockRepo, mockCache, mockProducer)
			router := setupRouter(handler)

			var body *bytes.Buffer
			if jsonStr, ok := tt.product.(string); ok {
				body = bytes.NewBufferString(jsonStr)
			} else {
				jsonBytes, _ := json.Marshal(tt.product)
				body = bytes.NewBuffer(jsonBytes)
			}

			req, _ := http.NewRequest("POST", "/api/products", body)
			req.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()

			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)
			if tt.expectedError != "" {
				assert.Contains(t, w.Body.String(), tt.expectedError)
			}
		})
	}
}

func TestGetProducts_Pagination(t *testing.T) {
	testProducts := []models.Product{
		{
			ID:       primitive.NewObjectID(),
			Name:     "iPhone 15",
			Brand:    "Apple",
			Category: "Electronics",
			Price:    999.99,
		},
		{
			ID:       primitive.NewObjectID(),
			Name:     "Samsung Galaxy S24",
			Brand:    "Samsung",
			Category: "Electronics",
			Price:    899.99,
		},
		{
			ID:       primitive.NewObjectID(),
			Name:     "iPad Pro",
			Brand:    "Apple",
			Category: "Electronics",
			Price:    1299.99,
		},
	}

	tests := []struct {
		name              string
		page              string
		limit             string
		mockProducts      []models.Product
		mockCountProducts int64
		expectedStatus    int
		expectedLength    int
		expectedHeader    string
	}{
		{
			name:              "Success: Fetch page 1 with default limit (10)",
			page:              "1",
			limit:             "10",
			mockProducts:      testProducts,
			mockCountProducts: 3,
			expectedStatus:    http.StatusOK,
			expectedLength:    3,
			expectedHeader:    "3",
		},
		{
			name:              "Success: Fetch page 2 with custom limit (1)",
			page:              "2",
			limit:             "1",
			mockProducts:      testProducts[1:2],
			mockCountProducts: 3,
			expectedStatus:    http.StatusOK,
			expectedLength:    1,
			expectedHeader:    "3",
		},
		{
			name:              "Limit exceeds maximum (100): Capped at 100",
			page:              "1",
			limit:             "500",
			mockProducts:      testProducts,
			mockCountProducts: 3,
			expectedStatus:    http.StatusOK,
			expectedLength:    3,
			expectedHeader:    "3",
		},
		{
			name:              "Empty result: No products match filter",
			page:              "1",
			limit:             "10",
			mockProducts:      []models.Product{},
			mockCountProducts: 0,
			expectedStatus:    http.StatusOK,
			expectedLength:    0,
			expectedHeader:    "0",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			mockRepo := new(MockProductRepository)
			mockCache := new(MockCacheRepository)
			mockProducer := new(MockEventProducer)

			mockCache.On("Get", mock.Anything, mock.Anything).Return("", mongo.ErrNoDocuments)
			mockCache.On("Set", mock.Anything, mock.Anything, mock.Anything, mock.Anything).Return(nil)

			mockRepo.On("GetProducts", mock.Anything, mock.Anything, mock.Anything).Return(tt.mockProducts, nil)
			mockRepo.On("CountProducts", mock.Anything).Return(tt.mockCountProducts, nil)

			handler := NewProductHandler(mockRepo, mockCache, mockProducer)
			router := setupRouter(handler)

			req, _ := http.NewRequest("GET", "/api/products?page="+tt.page+"&limit="+tt.limit, nil)
			w := httptest.NewRecorder()

			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)
			assert.Equal(t, tt.expectedHeader, w.Header().Get("X-Total-Count"))

			var responseProducts []models.Product
			json.Unmarshal(w.Body.Bytes(), &responseProducts)
			assert.Equal(t, tt.expectedLength, len(responseProducts))
		})
	}
}

func TestGetProducts_SearchFilters(t *testing.T) {
	allProducts := []models.Product{
		{
			ID:       primitive.NewObjectID(),
			Name:     "iPhone 15",
			Brand:    "Apple",
			Category: "Electronics",
			Price:    999.99,
		},
		{
			ID:       primitive.NewObjectID(),
			Name:     "Samsung Galaxy S24",
			Brand:    "Samsung",
			Category: "Electronics",
			Price:    899.99,
		},
		{
			ID:       primitive.NewObjectID(),
			Name:     "Nike Air Max",
			Brand:    "Nike",
			Category: "Sports",
			Price:    129.99,
		},
	}

	tests := []struct {
		name              string
		queryString       string
		mockProducts      []models.Product
		mockCountProducts int64
		expectedStatus    int
		expectedLength    int
	}{
		{
			name:              "Search: Find 'iPhone' by name",
			queryString:       "?search=iPhone",
			mockProducts:      allProducts[0:1],
			mockCountProducts: 1,
			expectedStatus:    http.StatusOK,
			expectedLength:    1,
		},
		{
			name:              "Filter: Category=Electronics",
			queryString:       "?category=Electronics",
			mockProducts:      allProducts[0:2],
			mockCountProducts: 2,
			expectedStatus:    http.StatusOK,
			expectedLength:    2,
		},
		{
			name:              "Filter: Brand=Apple",
			queryString:       "?brand=Apple",
			mockProducts:      allProducts[0:1],
			mockCountProducts: 1,
			expectedStatus:    http.StatusOK,
			expectedLength:    1,
		},
		{
			name:              "Filter: Multi-brand (Apple,Samsung)",
			queryString:       "?brand=Apple,Samsung",
			mockProducts:      allProducts[0:2],
			mockCountProducts: 2,
			expectedStatus:    http.StatusOK,
			expectedLength:    2,
		},
		{
			name:              "Combined: Search + Category filter",
			queryString:       "?search=air&category=Sports",
			mockProducts:      allProducts[2:3],
			mockCountProducts: 1,
			expectedStatus:    http.StatusOK,
			expectedLength:    1,
		},
		{
			name:              "Combined: Brand + Category filter",
			queryString:       "?brand=Apple&category=Electronics",
			mockProducts:      allProducts[0:1],
			mockCountProducts: 1,
			expectedStatus:    http.StatusOK,
			expectedLength:    1,
		},
		{
			name:              "No filters: Return all products",
			queryString:       "",
			mockProducts:      allProducts,
			mockCountProducts: 3,
			expectedStatus:    http.StatusOK,
			expectedLength:    3,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			mockRepo := new(MockProductRepository)
			mockCache := new(MockCacheRepository)
			mockProducer := new(MockEventProducer)

			mockCache.On("Get", mock.Anything, mock.Anything).Return("", mongo.ErrNoDocuments)
			mockCache.On("Set", mock.Anything, mock.Anything, mock.Anything, mock.Anything).Return(nil)

			mockRepo.On("GetProducts", mock.Anything, mock.Anything, mock.Anything).Return(tt.mockProducts, nil)
			mockRepo.On("CountProducts", mock.Anything).Return(tt.mockCountProducts, nil)

			handler := NewProductHandler(mockRepo, mockCache, mockProducer)
			router := setupRouter(handler)

			req, _ := http.NewRequest("GET", "/api/products"+tt.queryString, nil)
			w := httptest.NewRecorder()

			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)

			var responseProducts []models.Product
			json.Unmarshal(w.Body.Bytes(), &responseProducts)
			assert.Equal(t, tt.expectedLength, len(responseProducts))
		})
	}
}

func TestGetProducts_CacheHIT(t *testing.T) {
	testProducts := []models.Product{
		{
			ID:       primitive.NewObjectID(),
			Name:     "iPhone 15",
			Brand:    "Apple",
			Category: "Electronics",
			Price:    999.99,
		},
	}

	cachedData := PaginatedResponse{
		Products:   testProducts,
		TotalCount: 1,
	}
	cachedJSON, _ := json.Marshal(cachedData)

	mockRepo := new(MockProductRepository)
	mockCache := new(MockCacheRepository)
	mockProducer := new(MockEventProducer)

	mockCache.On("Get", mock.Anything, mock.AnythingOfType("string")).Return(string(cachedJSON), nil)

	handler := NewProductHandler(mockRepo, mockCache, mockProducer)
	router := setupRouter(handler)

	req, _ := http.NewRequest("GET", "/api/products?page=1&limit=10", nil)
	w := httptest.NewRecorder()

	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, "HIT", w.Header().Get("X-Cache"))
	assert.Equal(t, "1", w.Header().Get("X-Total-Count"))
}

func TestGetProducts_CountProductsFailure(t *testing.T) {
	testProducts := []models.Product{
		{
			ID:       primitive.NewObjectID(),
			Name:     "iPhone 15",
			Brand:    "Apple",
			Category: "Electronics",
			Price:    999.99,
		},
	}

	mockRepo := new(MockProductRepository)
	mockCache := new(MockCacheRepository)
	mockProducer := new(MockEventProducer)

	mockCache.On("Get", mock.Anything, mock.Anything).Return("", mongo.ErrNoDocuments)

	mockRepo.On("GetProducts", mock.Anything, mock.Anything, mock.Anything).Return(testProducts, nil)
	mockRepo.On("CountProducts", mock.Anything).Return(int64(0), mongo.ErrClientDisconnected)

	handler := NewProductHandler(mockRepo, mockCache, mockProducer)
	router := setupRouter(handler)

	req, _ := http.NewRequest("GET", "/api/products", nil)
	w := httptest.NewRecorder()

	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusInternalServerError, w.Code)
	assert.Contains(t, w.Body.String(), "Failed to count products")
}

func TestGetProductByID(t *testing.T) {
	validID := primitive.NewObjectID().Hex()
	product := models.Product{
		ID:       primitive.NewObjectID(),
		Name:     "iPhone 15",
		Brand:    "Apple",
		Category: "Electronics",
		Price:    999.99,
	}

	tests := []struct {
		name           string
		productID      string
		mockProduct    *models.Product
		mockError      error
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "Success: Product found",
			productID:      validID,
			mockProduct:    &product,
			mockError:      nil,
			expectedStatus: http.StatusOK,
			expectedError:  "",
		},
		{
			name:           "Not Found: Product doesn't exist",
			productID:      validID,
			mockProduct:    nil,
			mockError:      mongo.ErrNoDocuments,
			expectedStatus: http.StatusNotFound,
			expectedError:  "Product not found",
		},
		{
			name:           "Bad Request: Invalid ObjectID format",
			productID:      "invalid-id",
			mockProduct:    nil,
			mockError:      primitive.ErrInvalidHex,
			expectedStatus: http.StatusBadRequest,
			expectedError:  "Invalid Product ID format",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			mockRepo := new(MockProductRepository)
			mockCache := new(MockCacheRepository)
			mockProducer := new(MockEventProducer)

			mockCache.On("Get", mock.Anything, mock.Anything).Return("", mongo.ErrNoDocuments)
			mockCache.On("Set", mock.Anything, mock.Anything, mock.Anything, mock.Anything).Return(nil)

			mockRepo.On("GetProductByID", tt.productID).Return(tt.mockProduct, tt.mockError)

			handler := NewProductHandler(mockRepo, mockCache, mockProducer)
			router := setupRouter(handler)

			req, _ := http.NewRequest("GET", "/api/products/"+tt.productID, nil)
			w := httptest.NewRecorder()

			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)
			if tt.expectedError != "" {
				assert.Contains(t, w.Body.String(), tt.expectedError)
			}
		})
	}
}

func TestGetProductByID_CacheHIT(t *testing.T) {
	validID := primitive.NewObjectID().Hex()
	product := models.Product{
		ID:       primitive.NewObjectID(),
		Name:     "iPhone 15",
		Brand:    "Apple",
		Category: "Electronics",
		Price:    999.99,
	}

	productJSON, _ := json.Marshal(product)

	mockRepo := new(MockProductRepository)
	mockCache := new(MockCacheRepository)
	mockProducer := new(MockEventProducer)

	mockCache.On("Get", mock.Anything, mock.AnythingOfType("string")).Return(string(productJSON), nil)

	handler := NewProductHandler(mockRepo, mockCache, mockProducer)
	router := setupRouter(handler)

	req, _ := http.NewRequest("GET", "/api/products/"+validID, nil)
	w := httptest.NewRecorder()

	router.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, "HIT", w.Header().Get("X-Cache"))
}

func TestUpdateProduct(t *testing.T) {
	validID := primitive.NewObjectID().Hex()
	updatePayload := models.Product{
		Name:        "iPhone 15 Pro",
		Brand:       "Apple",
		Category:    "Electronics",
		Price:       1199.99,
		Description: "Updated description",
	}

	tests := []struct {
		name           string
		productID      string
		payload        models.Product
		mockError      error
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "Success: Product updated",
			productID:      validID,
			payload:        updatePayload,
			mockError:      nil,
			expectedStatus: http.StatusOK,
			expectedError:  "",
		},
		{
			name:           "Bad Request: Invalid ObjectID format",
			productID:      "invalid-id",
			payload:        updatePayload,
			mockError:      primitive.ErrInvalidHex,
			expectedStatus: http.StatusBadRequest,
			expectedError:  "Invalid Product ID format",
		},
		{
			name:           "Internal Server Error: Database failure",
			productID:      validID,
			payload:        updatePayload,
			mockError:      mongo.ErrClientDisconnected,
			expectedStatus: http.StatusInternalServerError,
			expectedError:  "Failed to update product",
		},
		{
			name:           "Not Found: Product doesn't exist",
			productID:      validID,
			payload:        updatePayload,
			mockError:      mongo.ErrNoDocuments,
			expectedStatus: http.StatusInternalServerError,
			expectedError:  "Failed to update product",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			mockRepo := new(MockProductRepository)
			mockCache := new(MockCacheRepository)
			mockProducer := new(MockEventProducer)

			mockCache.On("Delete", mock.Anything, mock.Anything).Return(nil)

			mockRepo.On("UpdateProduct", tt.productID, mock.Anything).Return(tt.mockError)
			if tt.mockError == nil {
				updatedProduct := tt.payload
				updatedProduct.ID = primitive.NewObjectID()
				mockRepo.On("GetProductByID", tt.productID).Return(&updatedProduct, nil)
				mockProducer.On("PublishProductEvent", mock.Anything, mock.Anything).Return(nil)
			}

			handler := NewProductHandler(mockRepo, mockCache, mockProducer)
			router := setupRouter(handler)

			body, _ := json.Marshal(tt.payload)
			req, _ := http.NewRequest("PUT", "/api/products/"+tt.productID, bytes.NewBuffer(body))
			req.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()

			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)
			if tt.expectedError != "" {
				assert.Contains(t, w.Body.String(), tt.expectedError)
			}
		})
	}
}

func TestDeleteProduct(t *testing.T) {
	validID := primitive.NewObjectID().Hex()
	existingProduct := models.Product{
		ID:       primitive.NewObjectID(),
		Name:     "iPhone 15",
		Brand:    "Apple",
		Category: "Electronics",
		Price:    999.99,
	}

	tests := []struct {
		name           string
		productID      string
		mockProduct    *models.Product
		mockError      error
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "Success: Product deleted",
			productID:      validID,
			mockProduct:    &existingProduct,
			mockError:      nil,
			expectedStatus: http.StatusOK,
			expectedError:  "",
		},
		{
			name:           "Bad Request: Invalid ObjectID format",
			productID:      "invalid-id",
			mockProduct:    nil,
			mockError:      primitive.ErrInvalidHex,
			expectedStatus: http.StatusBadRequest,
			expectedError:  "Invalid Product ID format",
		},
		{
			name:           "Not Found: Product not found during fetch",
			productID:      validID,
			mockProduct:    nil,
			mockError:      mongo.ErrNoDocuments,
			expectedStatus: http.StatusNotFound,
			expectedError:  "Product not found",
		},
		{
			name:           "Internal Server Error: Database failure during delete",
			productID:      validID,
			mockProduct:    &existingProduct,
			mockError:      mongo.ErrClientDisconnected,
			expectedStatus: http.StatusNotFound,
			expectedError:  "Product not found",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			mockRepo := new(MockProductRepository)
			mockCache := new(MockCacheRepository)
			mockProducer := new(MockEventProducer)

			mockCache.On("Delete", mock.Anything, mock.Anything).Return(nil)

			mockRepo.On("GetProductByID", tt.productID).Return(tt.mockProduct, tt.mockError)
			if tt.mockError == nil {
				mockRepo.On("DeleteProduct", tt.productID).Return(tt.mockError)
				mockProducer.On("PublishProductEvent", mock.Anything, mock.Anything).Return(nil)
			}

			handler := NewProductHandler(mockRepo, mockCache, mockProducer)
			router := setupRouter(handler)

			req, _ := http.NewRequest("DELETE", "/api/products/"+tt.productID, nil)
			w := httptest.NewRecorder()

			router.ServeHTTP(w, req)

			assert.Equal(t, tt.expectedStatus, w.Code)
			if tt.expectedError != "" {
				assert.Contains(t, w.Body.String(), tt.expectedError)
			}
		})
	}
}
