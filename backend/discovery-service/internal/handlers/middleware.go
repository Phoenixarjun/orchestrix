package handlers

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// RequireRole checks the X-User-Role header injected by the API Gateway.
// Roles may arrive with or without the "ROLE_" prefix (e.g. "ROLE_ADMIN" or "ADMIN"),
// so we strip the prefix before comparing so callers can pass plain names like "ADMIN".
func RequireRole(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		// The API Gateway sets this header after validating the JWT
		userRole := c.GetHeader("X-User-Role")

		if userRole == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Missing Role Header"})
			c.Abort()
			return
		}

		// Normalise: strip the "ROLE_" prefix if present so that
		// "ROLE_ADMIN" and "ADMIN" both match an allowedRole of "ADMIN".
		normalised := strings.TrimPrefix(userRole, "ROLE_")

		isAllowed := false
		for _, role := range allowedRoles {
			if normalised == role {
				isAllowed = true
				break
			}
		}

		if !isAllowed {
			c.JSON(http.StatusForbidden, gin.H{"error": "Access denied. Admin role required."})
			c.Abort()
			return
		}

		c.Next()
	}
}
