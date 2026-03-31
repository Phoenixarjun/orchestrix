package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// RequireAuth ensures the request came through the API Gateway and has a valid User ID
func RequireAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		userID := c.GetHeader("X-User-Id")
		userRole := c.GetHeader("X-User-Role")

		if userID == "" {
			// Fail-Fast: The Gateway should have blocked this, but we enforce Zero-Trust
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": "Unauthorized: Missing User ID context",
			})
			return
		}

		// Inject into the request context for the Handlers to use
		c.Set("userID", userID)
		c.Set("userRole", userRole)

		c.Next()
	}
}

// OptionalAuth is for public endpoints (like reading comments). 
// It sets the UserID if it exists, but doesn't block guests.
func OptionalAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		if userID := c.GetHeader("X-User-Id"); userID != "" {
			c.Set("userID", userID)
			c.Set("userRole", c.GetHeader("X-User-Role"))
		}
		c.Next()
	}
}