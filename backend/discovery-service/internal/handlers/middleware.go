package handlers

import (
	"net/http"
	"github.com/gin-gonic/gin"
)

// RequireRole checks the header injected by the API Gateway
func RequireRole(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		// The API Gateway will set this header after validating the JWT
		userRole := c.GetHeader("X-User-Role")

		if userRole == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Missing Role Header"})
			c.Abort() // Stop processing the request
			return
		}

		// Check if the user's role is in the list of allowed roles
		isAllowed := false
		for _, role := range allowedRoles {
			if userRole == role {
				isAllowed = true
				break
			}
		}

		if !isAllowed {
			c.JSON(http.StatusForbidden, gin.H{"error": "Forbidden: Insufficient Permissions"})
			c.Abort()
			return
		}

		c.Next() // Role is valid, proceed to the actual handler!
	}
}
