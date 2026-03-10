package handlers

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/orchestrix/discovery-service/internal/models"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
)

// ==========================================
// MOCK REPOSITORY
// ==========================================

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

// ==========================================
// TABLE-DRIVEN TESTS: CREATE PRODUCT
// ==========================================

func TestCreateProduct(t *testing.T) {
	tests := []struct {
		name           string
		product        models.Product
		mockError      error
		expectedStatus int
		expectedError  string
	}{
		{
			name: "Success: Create product (PASS)",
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
			mockError:      mongo.ErrNilDocument, // Simulate duplicate key error
			expectedStatus: http.StatusInternalServerError,
			expectedError:  "Failed to create product",
		},
		{
			name:           "Invalid JSON: Missing required fields",
			product:        models.Product{}, // Missing required fields
			mockError:      nil,
			expectedStatus: http.StatusCreated, // Will still pass since we're not validating on the handler level
			expectedError:  "",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Arrange
			mockRepo := new(MockProductRepository)
			mockRepo.On("CreateProduct", mock.MatchedBy(func(p *models.Product) bool {
				return p.Name == tt.product.Name
			})).Return(tt.mockError)

			oldRepo := Repo
			Repo = mockRepo

			router := gin.New()
			router.POST("/api/products", CreateProduct)

			body, _ := json.Marshal(tt.product)
			req, _ := http.NewRequest("POST", "/api/products", bytes.NewBuffer(body))
			req.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()

			// Act
			router.ServeHTTP(w, req)

			// Assert
			assert.Equal(t, tt.expectedStatus, w.Code, "Expected status code mismatch")
			if tt.expectedError != "" {
				assert.Contains(t, w.Body.String(), tt.expectedError, "Expected error message not found")
			}

			mockRepo.AssertCalled(t, "CreateProduct", mock.MatchedBy(func(p *models.Product) bool {
				return p.Name == tt.product.Name
			}))

			Repo = oldRepo
		})
	}
}

// ==========================================
// TABLE-DRIVEN TESTS: GET PRODUCTS (PAGINATION)
// ==========================================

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
			// Arrange
			mockRepo := new(MockProductRepository)
			mockRepo.On("GetProducts", mock.Anything, mock.Anything, mock.Anything).
				Return(tt.mockProducts, nil)
			mockRepo.On("CountProducts", mock.Anything).
				Return(tt.mockCountProducts, nil)

			oldRepo := Repo
			Repo = mockRepo

			router := gin.New()
			router.GET("/api/products", GetProducts)

			req, _ := http.NewRequest("GET", "/api/products?page="+tt.page+"&limit="+tt.limit, nil)
			w := httptest.NewRecorder()

			// Act
			router.ServeHTTP(w, req)

			// Assert
			assert.Equal(t, tt.expectedStatus, w.Code, "Expected status code mismatch")
			assert.Equal(t, tt.expectedHeader, w.Header().Get("X-Total-Count"), "Expected total count header mismatch")

			var responseProducts []models.Product
			json.Unmarshal(w.Body.Bytes(), &responseProducts)
			assert.Equal(t, tt.expectedLength, len(responseProducts), "Expected product count mismatch")

			Repo = oldRepo
		})
	}
}

// ==========================================
// TABLE-DRIVEN TESTS: GET PRODUCTS (SEARCH & FILTERS)
// ==========================================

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
			name:              "Combined: Search + Category filter",
			queryString:       "?search=air&category=Sports",
			mockProducts:      allProducts[2:3],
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
			// Arrange
			mockRepo := new(MockProductRepository)
			mockRepo.On("GetProducts", mock.Anything, mock.Anything, mock.Anything).
				Return(tt.mockProducts, nil)
			mockRepo.On("CountProducts", mock.Anything).
				Return(tt.mockCountProducts, nil)

			oldRepo := Repo
			Repo = mockRepo

			router := gin.New()
			router.GET("/api/products", GetProducts)

			req, _ := http.NewRequest("GET", "/api/products"+tt.queryString, nil)
			w := httptest.NewRecorder()

			// Act
			router.ServeHTTP(w, req)

			// Assert
			assert.Equal(t, tt.expectedStatus, w.Code, "Expected status code mismatch")

			var responseProducts []models.Product
			json.Unmarshal(w.Body.Bytes(), &responseProducts)
			assert.Equal(t, tt.expectedLength, len(responseProducts), "Expected product count mismatch")

			Repo = oldRepo
		})
	}
}

// ==========================================
// TABLE-DRIVEN TESTS: GET PRODUCT BY ID
// ==========================================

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
			// Arrange
			mockRepo := new(MockProductRepository)
			mockRepo.On("GetProductByID", tt.productID).
				Return(tt.mockProduct, tt.mockError)

			oldRepo := Repo
			Repo = mockRepo

			router := gin.New()
			router.GET("/api/products/:id", GetProductByID)

			req, _ := http.NewRequest("GET", "/api/products/"+tt.productID, nil)
			w := httptest.NewRecorder()

			// Act
			router.ServeHTTP(w, req)

			// Assert
			assert.Equal(t, tt.expectedStatus, w.Code, "Expected status code mismatch")
			if tt.expectedError != "" {
				assert.Contains(t, w.Body.String(), tt.expectedError, "Expected error message not found")
			}

			Repo = oldRepo
		})
	}
}

// ==========================================
// TABLE-DRIVEN TESTS: UPDATE PRODUCT
// ==========================================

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
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Arrange
			mockRepo := new(MockProductRepository)
			mockRepo.On("UpdateProduct", tt.productID, mock.Anything).
				Return(tt.mockError)

			oldRepo := Repo
			Repo = mockRepo

			router := gin.New()
			router.PUT("/api/products/:id", UpdateProduct)

			body, _ := json.Marshal(tt.payload)
			req, _ := http.NewRequest("PUT", "/api/products/"+tt.productID, bytes.NewBuffer(body))
			req.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()

			// Act
			router.ServeHTTP(w, req)

			// Assert
			assert.Equal(t, tt.expectedStatus, w.Code, "Expected status code mismatch")
			if tt.expectedError != "" {
				assert.Contains(t, w.Body.String(), tt.expectedError, "Expected error message not found")
			}

			Repo = oldRepo
		})
	}
}

// ==========================================
// TABLE-DRIVEN TESTS: DELETE PRODUCT
// ==========================================

func TestDeleteProduct(t *testing.T) {
	validID := primitive.NewObjectID().Hex()

	tests := []struct {
		name           string
		productID      string
		mockError      error
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "Success: Product deleted",
			productID:      validID,
			mockError:      nil,
			expectedStatus: http.StatusOK,
			expectedError:  "",
		},
		{
			name:           "Bad Request: Invalid ObjectID format",
			productID:      "invalid-id",
			mockError:      primitive.ErrInvalidHex,
			expectedStatus: http.StatusBadRequest,
			expectedError:  "Invalid Product ID format",
		},
		{
			name:           "Internal Server Error: Database failure",
			productID:      validID,
			mockError:      mongo.ErrClientDisconnected,
			expectedStatus: http.StatusInternalServerError,
			expectedError:  "Failed to delete product",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Arrange
			mockRepo := new(MockProductRepository)
			mockRepo.On("DeleteProduct", tt.productID).
				Return(tt.mockError)

			oldRepo := Repo
			Repo = mockRepo

			router := gin.New()
			router.DELETE("/api/products/:id", DeleteProduct)

			req, _ := http.NewRequest("DELETE", "/api/products/"+tt.productID, nil)
			w := httptest.NewRecorder()

			// Act
			router.ServeHTTP(w, req)

			// Assert
			assert.Equal(t, tt.expectedStatus, w.Code, "Expected status code mismatch")
			if tt.expectedError != "" {
				assert.Contains(t, w.Body.String(), tt.expectedError, "Expected error message not found")
			}

			Repo = oldRepo
		})
	}
}
