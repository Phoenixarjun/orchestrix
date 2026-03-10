package handlers

import (
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/orchestrix/discovery-service/internal/models"
	"github.com/orchestrix/discovery-service/internal/repository"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
)

// --- Dependency Injection Seam ---
// This allows us to mock the database layer during testing.
type ProductRepository interface {
	CreateProduct(product *models.Product) error
	GetProducts(filter bson.M, page int64, limit int64) ([]models.Product, error)
	CountProducts(filter bson.M) (int64, error)
	GetProductByID(id string) (*models.Product, error)
	UpdateProduct(id string, updatedData *models.Product) error
	DeleteProduct(id string) error
}

type mongoRepo struct{}

func (m *mongoRepo) CreateProduct(p *models.Product) error { return repository.CreateProduct(p) }
func (m *mongoRepo) GetProducts(f bson.M, p int64, l int64) ([]models.Product, error) { return repository.GetProducts(f, p, l) }
func (m *mongoRepo) CountProducts(f bson.M) (int64, error) { return repository.CountProducts(f) }
func (m *mongoRepo) GetProductByID(id string) (*models.Product, error) { return repository.GetProductByID(id) }
func (m *mongoRepo) UpdateProduct(id string, p *models.Product) error { return repository.UpdateProduct(id, p) }
func (m *mongoRepo) DeleteProduct(id string) error { return repository.DeleteProduct(id) }

// Repo is the package-level repository instance, default to real DB.
var Repo ProductRepository = &mongoRepo{}

// POST /api/products
func CreateProduct(c *gin.Context) {
	var product models.Product

	// BindJSON translates the incoming HTTP JSON into our Go Struct
	if err := c.ShouldBindJSON(&product); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Call the Database layer
	if err := Repo.CreateProduct(&product); err != nil {
		// --- NEW: Check if the error is a MongoDB Duplicate Key Error ---
		if mongo.IsDuplicateKeyError(err) {
			c.JSON(http.StatusConflict, gin.H{"error": "A product with this name already exists"})
			return
		}
		
		// Otherwise, it's a generic server error
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create product"})
		return
	}

	// Return 201 Created
	c.JSON(http.StatusCreated, product)
}


// GET /api/products
func GetProducts(c *gin.Context) {
	// 1. Initialize an empty MongoDB filter
	filter := bson.M{}

	// 2. Exact Match Filter: Category (e.g., ?category=Electronics,Fashion)
	if category := c.Query("category"); category != "" {
		categories := strings.Split(category, ",")
		var regexCategories []primitive.Regex
		for _, cat := range categories {
			regexCategories = append(regexCategories, primitive.Regex{Pattern: "^" + strings.TrimSpace(cat) + "$", Options: "i"})
		}
		filter["category"] = bson.M{"$in": regexCategories}
	}

	// 3. Exact Match Filter: Brand (e.g., ?brand=Sony,Apple)
	if brand := c.Query("brand"); brand != "" {
		brands := strings.Split(brand, ",")
		var regexBrands []primitive.Regex
		for _, b := range brands {
			regexBrands = append(regexBrands, primitive.Regex{Pattern: "^" + strings.TrimSpace(b) + "$", Options: "i"})
		}
		filter["brand"] = bson.M{"$in": regexBrands}
	}

	// 4. Smart Multi-Word Search
	if search := c.Query("search"); search != "" {
		// Split the search string into individual words (e.g., "apple mobile" -> ["apple", "mobile"])
		words := strings.Fields(search)
		var searchConditions []bson.M

		for _, word := range words {
			// For each word, look in Name OR Brand OR Category
			condition := bson.M{
				"$or": []bson.M{
					{"name": bson.M{"$regex": primitive.Regex{Pattern: word, Options: "i"}}},
					{"brand": bson.M{"$regex": primitive.Regex{Pattern: word, Options: "i"}}},
					{"category": bson.M{"$regex": primitive.Regex{Pattern: word, Options: "i"}}},
				},
			}
			searchConditions = append(searchConditions, condition)
		}

		// Require ALL words to match somewhere in the document
		filter["$and"] = searchConditions
	}

	// 5. Pass the filter to the database
	// --- NEW: Pagination Logic ---
	// Default to page 1, limit 10 if not provided by the frontend
	page, _ := strconv.ParseInt(c.DefaultQuery("page", "1"), 10, 64)
	limit, _ := strconv.ParseInt(c.DefaultQuery("limit", "10"), 10, 64)

	// Prevent malicious users from requesting 1 million items at once
	if limit > 100 {
		limit = 100
	}

	// Pass page and limit to the repository
	products, err := Repo.GetProducts(filter, page, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch products"})
		return
	}

	// Count total products for pagination
	totalCount, err := Repo.CountProducts(filter)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to count products"})
		return
	}

	// Make sure frontend can access this header
	c.Header("Access-Control-Expose-Headers", "X-Total-Count")
	c.Header("X-Total-Count", strconv.FormatInt(totalCount, 10))

	c.JSON(http.StatusOK, products)
}

// GET /api/products/:id
func GetProductByID(c *gin.Context) {
	// Grab the ":id" parameter from the URL
	id := c.Param("id")

	product, err := Repo.GetProductByID(id)
	if err != nil {
		// New: Handle Invalid ObjectID Hex length specifically
		if err == primitive.ErrInvalidHex {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid Product ID format"})
			return
		}

		// If Mongo can't find it, return a classic 404 Not Found
		c.JSON(http.StatusNotFound, gin.H{"error": "Product not found"})
		return
	}

	c.JSON(http.StatusOK, product)
}

// PUT /api/products/:id
func UpdateProduct(c *gin.Context) {
	id := c.Param("id")
	var product models.Product

	if err := c.ShouldBindJSON(&product); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := Repo.UpdateProduct(id, &product); err != nil {
		// New: Handle Invalid ObjectID format
		if err == primitive.ErrInvalidHex {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid Product ID format"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update product"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Product updated successfully"})
}

// DELETE /api/products/:id
func DeleteProduct(c *gin.Context) {
	id := c.Param("id")

	if err := Repo.DeleteProduct(id); err != nil {
		// New: Handle Invalid ObjectID format
		if err == primitive.ErrInvalidHex {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid Product ID format"})
			return
		}

		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete product"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Product deleted successfully"})
}
