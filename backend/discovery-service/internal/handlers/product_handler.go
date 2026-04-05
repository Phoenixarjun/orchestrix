package handlers

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/orchestrix/discovery-service/internal/domain"
	"github.com/orchestrix/discovery-service/internal/models"
	"github.com/orchestrix/discovery-service/internal/repository"
	"github.com/redis/go-redis/v9"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
)

// --- Dependency Injection Seams ---

type ProductRepository interface {
	CreateProduct(product *models.Product) error
	GetProducts(filter bson.M, page int64, limit int64) ([]models.Product, error)
	CountProducts(filter bson.M) (int64, error)
	GetProductByID(id string) (*models.Product, error)
	UpdateProduct(id string, updatedData *models.Product) error
	DeleteProduct(id string) error
}

type EventProducer interface {
	PublishProductEvent(eventType domain.EventType, product *models.Product) error
}

// CacheRepository isolates Redis logic for easy testing
type CacheRepository interface {
	Get(ctx context.Context, key string) (string, error)
	Set(ctx context.Context, key string, value interface{}, expiration time.Duration) error
	Delete(ctx context.Context, key string) error
}

type mongoRepo struct {
	repo *repository.MongoProductRepository
}

func NewMongoRepo(coll *mongo.Collection) ProductRepository {
	return &mongoRepo{
		repo: repository.NewMongoProductRepository(coll),
	}
}

func (m *mongoRepo) CreateProduct(p *models.Product) error { return m.repo.CreateProduct(p) }
func (m *mongoRepo) GetProducts(f bson.M, p int64, l int64) ([]models.Product, error) {
	return m.repo.GetProducts(f, p, l)
}
func (m *mongoRepo) CountProducts(f bson.M) (int64, error) { return m.repo.CountProducts(f) }
func (m *mongoRepo) GetProductByID(id string) (*models.Product, error) {
	return m.repo.GetProductByID(id)
}
func (m *mongoRepo) UpdateProduct(id string, p *models.Product) error {
	return m.repo.UpdateProduct(id, p)
}
func (m *mongoRepo) DeleteProduct(id string) error { return m.repo.DeleteProduct(id) }

type noOpProducer struct{}

func (n *noOpProducer) PublishProductEvent(et domain.EventType, p *models.Product) error { return nil }

type RedisCache struct {
	Client *redis.Client
}

func (r *RedisCache) Get(ctx context.Context, key string) (string, error) {
	return r.Client.Get(ctx, key).Result()
}
func (r *RedisCache) Set(ctx context.Context, key string, value interface{}, exp time.Duration) error {
	bytes, _ := json.Marshal(value)
	return r.Client.Set(ctx, key, bytes, exp).Err()
}
func (r *RedisCache) Delete(ctx context.Context, key string) error {
	return r.Client.Del(ctx, key).Err()
}

type NoOpCache struct{}

func (n *NoOpCache) Get(ctx context.Context, key string) (string, error) { return "", redis.Nil }
func (n *NoOpCache) Set(ctx context.Context, key string, value interface{}, exp time.Duration) error {
	return nil
}
func (n *NoOpCache) Delete(ctx context.Context, key string) error { return nil }

func NewNoOpCache() CacheRepository {
	return &NoOpCache{}
}

type ProductHandler struct {
	Repo     ProductRepository
	Cache    CacheRepository
	Producer EventProducer
}

func NewProductHandler(repo ProductRepository, cache CacheRepository, prod EventProducer) *ProductHandler {
	return &ProductHandler{
		Repo:     repo,
		Cache:    cache,
		Producer: prod,
	}
}

// --- Wrapper Struct for Caching Paginated Results ---
type PaginatedResponse struct {
	Products   []models.Product `json:"products"`
	TotalCount int64            `json:"totalCount"`
}

// POST /api/products
func (h *ProductHandler) CreateProduct(c *gin.Context) {
	var product models.Product

	if err := c.ShouldBindJSON(&product); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request payload: " + err.Error()})
		return
	}

	if err := h.Repo.CreateProduct(&product); err != nil {
		if mongo.IsDuplicateKeyError(err) {
			c.JSON(http.StatusConflict, gin.H{"error": "A product with this name already exists"})
			return
		}
		log.Printf("Failed to create product in DB: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create product"})
		return
	}

	_ = h.Producer.PublishProductEvent(domain.ProductCreated, &product)
	c.JSON(http.StatusCreated, product)
}

// GET /api/products
func (h *ProductHandler) GetProducts(c *gin.Context) {
	// 1. Generate a deterministic Cache Key based on the exact URL query string
	cacheKey := "products:search:" + c.Request.URL.Query().Encode()

	// 2. Fast Cache Check (Timeout after 200ms so we don't block the user if Redis hangs)
	ctx, cancel := context.WithTimeout(context.Background(), 200*time.Millisecond)
	defer cancel()

	cachedData, err := h.Cache.Get(ctx, cacheKey)
	if err == nil && cachedData != "" {
		// CACHE HIT! Return immediately.
		var response PaginatedResponse
		_ = json.Unmarshal([]byte(cachedData), &response)

		c.Header("Access-Control-Expose-Headers", "X-Total-Count, X-Cache")
		c.Header("X-Total-Count", strconv.FormatInt(response.TotalCount, 10))
		c.Header("X-Cache", "HIT") // Tell the frontend it came from memory
		c.JSON(http.StatusOK, response.Products)
		return
	}

	// 3. CACHE MISS. Fallback to MongoDB Processing
	filter := bson.M{}

	if category := c.Query("category"); category != "" {
		categories := strings.Split(category, ",")
		var regexCategories []primitive.Regex
		for _, cat := range categories {
			regexCategories = append(regexCategories, primitive.Regex{Pattern: "^" + strings.TrimSpace(cat) + "$", Options: "i"})
		}
		filter["category"] = bson.M{"$in": regexCategories}
	}

	if brand := c.Query("brand"); brand != "" {
		brands := strings.Split(brand, ",")
		var regexBrands []primitive.Regex
		for _, b := range brands {
			regexBrands = append(regexBrands, primitive.Regex{Pattern: "^" + strings.TrimSpace(b) + "$", Options: "i"})
		}
		filter["brand"] = bson.M{"$in": regexBrands}
	}

	if search := c.Query("search"); search != "" {
		words := strings.Fields(search)
		var searchConditions []bson.M

		for _, word := range words {
			condition := bson.M{
				"$or": []bson.M{
					{"name": bson.M{"$regex": primitive.Regex{Pattern: word, Options: "i"}}},
					{"brand": bson.M{"$regex": primitive.Regex{Pattern: word, Options: "i"}}},
					{"category": bson.M{"$regex": primitive.Regex{Pattern: word, Options: "i"}}},
				},
			}
			searchConditions = append(searchConditions, condition)
		}
		filter["$and"] = searchConditions
	}

	if ids := c.Query("ids"); ids != "" {
		idList := strings.Split(ids, ",")
		var objectIdList []primitive.ObjectID
		for _, idStr := range idList {
			idStr = strings.TrimSpace(idStr)
			if oid, err := primitive.ObjectIDFromHex(idStr); err == nil {
				objectIdList = append(objectIdList, oid)
			}
		}
		if len(objectIdList) > 0 {
			filter["_id"] = bson.M{"$in": objectIdList}
		}
	}

	page, _ := strconv.ParseInt(c.DefaultQuery("page", "1"), 10, 64)
	limit, _ := strconv.ParseInt(c.DefaultQuery("limit", "10"), 10, 64)
	if limit > 100 {
		limit = 100
	}

	products, err := h.Repo.GetProducts(filter, page, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch products"})
		return
	}

	totalCount, err := h.Repo.CountProducts(filter)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to count products"})
		return
	}

	// 4. Save to Cache asynchronously (Fire and Forget) so we don't delay the HTTP response
	go func() {
		bgCtx, bgCancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer bgCancel()

		payload := PaginatedResponse{Products: products, TotalCount: totalCount}
		// Expire the list cache every 3 minutes (Eventual Consistency)
		_ = h.Cache.Set(bgCtx, cacheKey, payload, 3*time.Minute)
	}()

	c.Header("Access-Control-Expose-Headers", "X-Total-Count, X-Cache")
	c.Header("X-Total-Count", strconv.FormatInt(totalCount, 10))
	c.Header("X-Cache", "MISS")
	c.JSON(http.StatusOK, products)
}

// GET /api/products/:id
func (h *ProductHandler) GetProductByID(c *gin.Context) {
	id := c.Param("id")
	cacheKey := "product:id:" + id

	// 1. Fast Cache Check
	ctx, cancel := context.WithTimeout(context.Background(), 200*time.Millisecond)
	defer cancel()

	cachedData, err := h.Cache.Get(ctx, cacheKey)
	if err == nil && cachedData != "" {
		var product models.Product
		_ = json.Unmarshal([]byte(cachedData), &product)
		c.Header("X-Cache", "HIT")
		c.JSON(http.StatusOK, product)
		return
	}

	// 2. Cache Miss - Hit DB
	product, err := h.Repo.GetProductByID(id)
	if err != nil {
		if err == primitive.ErrInvalidHex {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid Product ID format"})
			return
		}
		c.JSON(http.StatusNotFound, gin.H{"error": "Product not found"})
		return
	}

	// 3. Save to Cache
	go func() {
		bgCtx, bgCancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer bgCancel()
		_ = h.Cache.Set(bgCtx, cacheKey, product, 1*time.Hour) // Cache specific items for longer
	}()

	c.Header("X-Cache", "MISS")
	c.JSON(http.StatusOK, product)
}

// PUT /api/products/:id
func (h *ProductHandler) UpdateProduct(c *gin.Context) {
	id := c.Param("id")
	var product models.Product

	if err := c.ShouldBindJSON(&product); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request payload: " + err.Error()})
		return
	}

	if err := h.Repo.UpdateProduct(id, &product); err != nil {
		if err == primitive.ErrInvalidHex {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid Product ID format"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update product"})
		return
	}

	// Targeted Cache Invalidation
	ctx, cancel := context.WithTimeout(context.Background(), 1*time.Second)
	defer cancel()
	_ = h.Cache.Delete(ctx, "product:id:"+id)

	updatedProduct, fetchErr := h.Repo.GetProductByID(id)
	if fetchErr == nil && updatedProduct != nil {
		_ = h.Producer.PublishProductEvent(domain.ProductUpdated, updatedProduct)
	}

	c.JSON(http.StatusOK, gin.H{"message": "Product updated successfully"})
}

// DELETE /api/products/:id
func (h *ProductHandler) DeleteProduct(c *gin.Context) {
	id := c.Param("id")

	productToDelete, fetchErr := h.Repo.GetProductByID(id)
	if fetchErr != nil {
		if fetchErr == primitive.ErrInvalidHex {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid Product ID format"})
			return
		}
		c.JSON(http.StatusNotFound, gin.H{"error": "Product not found"})
		return
	}

	if err := h.Repo.DeleteProduct(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete product"})
		return
	}

	// Targeted Cache Invalidation
	ctx, cancel := context.WithTimeout(context.Background(), 1*time.Second)
	defer cancel()
	_ = h.Cache.Delete(ctx, "product:id:"+id)

	if productToDelete != nil {
		_ = h.Producer.PublishProductEvent(domain.ProductDeleted, productToDelete)
	}

	c.JSON(http.StatusOK, gin.H{"message": "Product deleted successfully"})
}
