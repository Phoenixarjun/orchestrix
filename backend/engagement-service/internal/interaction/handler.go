package interaction

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/orchestrix/engagement-service/internal/domain"
)

type interactionHandler struct {
	service domain.InteractionService
}

// NewInteractionHandler wires the HTTP routes to the Service logic
func NewInteractionHandler(r *gin.RouterGroup, service domain.InteractionService, authMiddleware gin.HandlerFunc, optionalAuth gin.HandlerFunc) {
	handler := &interactionHandler{service: service}

	// Protected Routes (Must be logged in to like/favorite/share)
	protected := r.Group("/products").Use(authMiddleware)
	protected.POST("/:product_id/like", handler.SetLike)
	protected.DELETE("/:product_id/like", handler.RemoveLike)
	
	protected.POST("/:product_id/favorite", handler.SetFavorite)
	protected.DELETE("/:product_id/favorite", handler.RemoveFavorite)
	
	protected.POST("/:product_id/share", handler.ShareProduct)

	// Public Routes (Anyone can see the total likes, but OptionalAuth flags if they liked it)
	public := r.Group("/products").Use(optionalAuth)
	public.GET("/:product_id/stats", handler.GetProductStats)
}

func (h *interactionHandler) SetLike(c *gin.Context) {
	productID := c.Param("product_id")
	userID := c.GetString("userID") // Extracted securely from the Middleware

	err := h.service.SetLike(c.Request.Context(), productID, userID, true)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to process like"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Product liked successfully"})
}

func (h *interactionHandler) RemoveLike(c *gin.Context) {
	productID := c.Param("product_id")
	userID := c.GetString("userID")

	err := h.service.SetLike(c.Request.Context(), productID, userID, false)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to cancel like"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Product like removed successfully"})
}

func (h *interactionHandler) SetFavorite(c *gin.Context) {
	productID := c.Param("product_id")
	userID := c.GetString("userID")

	err := h.service.SetFavorite(c.Request.Context(), productID, userID, true)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to process favorite"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Product added to favorites"})
}

func (h *interactionHandler) RemoveFavorite(c *gin.Context) {
	productID := c.Param("product_id")
	userID := c.GetString("userID")

	err := h.service.SetFavorite(c.Request.Context(), productID, userID, false)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to remove favorite"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Product removed from favorites"})
}

func (h *interactionHandler) ShareProduct(c *gin.Context) {
	productID := c.Param("product_id")
	userID := c.GetString("userID")

	err := h.service.ShareProduct(c.Request.Context(), productID, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to process share"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Product shared successfully"})
}

func (h *interactionHandler) GetProductStats(c *gin.Context) {
	productID := c.Param("product_id")
	userID := c.GetString("userID")

	// This instantly hits the Valkey/Redis cache via the Service layer
	totalLikes, isLiked, err := h.service.GetProductStats(c.Request.Context(), productID, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch stats"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"product_id":       productID,
			"total_likes":      totalLikes,
			"is_liked_by_user": isLiked,
		},
	})
}