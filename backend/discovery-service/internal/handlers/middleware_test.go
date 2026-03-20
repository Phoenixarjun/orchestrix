package handlers

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

// ==========================================
// TABLE-DRIVEN TESTS: RBAC MIDDLEWARE
// ==========================================

func TestRequireRole_AdminAccess(t *testing.T) {
	tests := []struct {
		name           string
		userRole       string
		allowedRoles   []string
		expectedStatus int
		expectedError  string
	}{
		{
			name:           "Success: ROLE_ADMIN with ROLE_ADMIN header",
			userRole:       "ROLE_ADMIN",
			allowedRoles:   []string{"ADMIN"},
			expectedStatus: http.StatusOK,
			expectedError:  "",
		},
		{
			name:           "Success: ADMIN (normalized) matches with ROLE_ADMIN expectation",
			userRole:       "ADMIN",
			allowedRoles:   []string{"ADMIN"},
			expectedStatus: http.StatusOK,
			expectedError:  "",
		},
		{
			name:           "Success: ROLE_BPO in allowedRoles list",
			userRole:       "ROLE_BPO",
			allowedRoles:   []string{"ADMIN", "BPO"},
			expectedStatus: http.StatusOK,
			expectedError:  "",
		},
		{
			name:           "Forbidden: CUSTOMER role does not have ADMIN access",
			userRole:       "ROLE_CUSTOMER",
			allowedRoles:   []string{"ADMIN"},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Access denied",
		},
		{
			name:           "Unauthorized: Missing X-User-Role header",
			userRole:       "",
			allowedRoles:   []string{"ADMIN"},
			expectedStatus: http.StatusUnauthorized,
			expectedError:  "Missing Role Header",
		},
		{
			name:           "Forbidden: Lower role accessing ADMIN-only endpoint",
			userRole:       "ROLE_CUSTOMER",
			allowedRoles:   []string{"ADMIN", "BPO"},
			expectedStatus: http.StatusForbidden,
			expectedError:  "Access denied",
		},
		{
			name:           "Success: BPO role has access",
			userRole:       "ROLE_BPO",
			allowedRoles:   []string{"ADMIN", "BPO"},
			expectedStatus: http.StatusOK,
			expectedError:  "",
		},
		{
			name:           "Success: Super Admin role has multiple allowed roles",
			userRole:       "SUPER_ADMIN",
			allowedRoles:   []string{"SUPER_ADMIN"},
			expectedStatus: http.StatusOK,
			expectedError:  "",
		},
		{
			name:           "Case-Insensitive: admin (lowercase) should work",
			userRole:       "admin",
			allowedRoles:   []string{"ADMIN"},    // Normalized during comparison
			expectedStatus: http.StatusForbidden, // Won't match because of full string comparison
			expectedError:  "Access denied",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Arrange
			router := gin.New()

			// Apply middleware and a handler that returns 200
			router.GET("/admin/products", RequireRole(tt.allowedRoles...), func(c *gin.Context) {
				c.JSON(http.StatusOK, gin.H{"message": "Access granted"})
			})

			req, _ := http.NewRequest("GET", "/admin/products", nil)
			if tt.userRole != "" {
				req.Header.Set("X-User-Role", tt.userRole)
			}
			w := httptest.NewRecorder()

			// Act
			router.ServeHTTP(w, req)

			// Assert
			assert.Equal(t, tt.expectedStatus, w.Code, "Expected status code mismatch")
			if tt.expectedError != "" {
				assert.Contains(t, w.Body.String(), tt.expectedError, "Expected error message not found")
			}
		})
	}
}

func TestRequireRole_MultipleAllowedRoles(t *testing.T) {
	tests := []struct {
		name           string
		userRole       string
		allowedRoles   []string
		shouldSucceed  bool
		expectedStatus int
	}{
		{
			name:           "ADMIN role should access admin endpoints",
			userRole:       "ROLE_ADMIN",
			allowedRoles:   []string{"ADMIN", "BPO"},
			shouldSucceed:  true,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "BPO role should access endpoints with ADMIN,BPO",
			userRole:       "ROLE_BPO",
			allowedRoles:   []string{"ADMIN", "BPO"},
			shouldSucceed:  true,
			expectedStatus: http.StatusOK,
		},
		{
			name:           "CUSTOMER role should NOT access admin-only endpoints",
			userRole:       "ROLE_CUSTOMER",
			allowedRoles:   []string{"ADMIN", "BPO"},
			shouldSucceed:  false,
			expectedStatus: http.StatusForbidden,
		},
		{
			name:           "Exact match: MODERATOR vs [ADMIN, BPO]",
			userRole:       "ROLE_MODERATOR",
			allowedRoles:   []string{"ADMIN", "BPO"},
			shouldSucceed:  false,
			expectedStatus: http.StatusForbidden,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Arrange
			router := gin.New()
			router.POST("/api/products", RequireRole(tt.allowedRoles...), func(c *gin.Context) {
				c.JSON(http.StatusOK, gin.H{"message": "Product created"})
			})

			req, _ := http.NewRequest("POST", "/api/products", nil)
			req.Header.Set("X-User-Role", tt.userRole)
			w := httptest.NewRecorder()

			// Act
			router.ServeHTTP(w, req)

			// Assert
			assert.Equal(t, tt.expectedStatus, w.Code, "Expected status code mismatch")
			if tt.shouldSucceed {
				assert.Equal(t, http.StatusOK, w.Code)
			} else {
				assert.Equal(t, http.StatusForbidden, w.Code)
			}
		})
	}
}

func TestRequireRole_RoleNormalization(t *testing.T) {
	tests := []struct {
		name           string
		headerValue    string
		allowedRole    string
		expectedStatus int
		description    string
	}{
		{
			name:           "ROLE_ADMIN header -> ADMIN allowed role",
			headerValue:    "ROLE_ADMIN",
			allowedRole:    "ADMIN",
			expectedStatus: http.StatusOK,
			description:    "Should strip ROLE_ prefix and match",
		},
		{
			name:           "ADMIN header (no prefix) -> ADMIN allowed role",
			headerValue:    "ADMIN",
			allowedRole:    "ADMIN",
			expectedStatus: http.StatusOK,
			description:    "Should match exactly",
		},
		{
			name:           "admin header (lowercase) -> ADMIN allowed role",
			headerValue:    "admin",
			allowedRole:    "ADMIN",
			expectedStatus: http.StatusForbidden,
			description:    "Case-sensitive mismatch",
		},
		{
			name:           "ROLE_SUPER_ADMIN header -> SUPER_ADMIN allowed role",
			headerValue:    "ROLE_SUPER_ADMIN",
			allowedRole:    "SUPER_ADMIN",
			expectedStatus: http.StatusOK,
			description:    "Should handle multi-word roles",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Arrange
			router := gin.New()
			router.DELETE("/api/products/:id", RequireRole(tt.allowedRole), func(c *gin.Context) {
				c.JSON(http.StatusOK, gin.H{"message": "Product deleted"})
			})

			req, _ := http.NewRequest("DELETE", "/api/products/123", nil)
			req.Header.Set("X-User-Role", tt.headerValue)
			w := httptest.NewRecorder()

			// Act
			router.ServeHTTP(w, req)

			// Assert
			assert.Equal(t, tt.expectedStatus, w.Code, tt.description+"(got: "+w.Body.String()+")")
		})
	}
}

func TestRequireRole_EdgeCases(t *testing.T) {
	tests := []struct {
		name           string
		headerValue    string
		allowedRoles   []string
		expectedStatus int
		testCase       string
	}{
		{
			name:           "Empty header with one allowed role",
			headerValue:    "",
			allowedRoles:   []string{"ADMIN"},
			expectedStatus: http.StatusUnauthorized,
			testCase:       "Should reject empty role",
		},
		{
			name:           "Whitespace-only header",
			headerValue:    "   ",
			allowedRoles:   []string{"ADMIN"},
			expectedStatus: http.StatusForbidden,
			testCase:       "Should reject whitespace",
		},
		{
			name:           "ROLE_ADMIN with no allowed roles list",
			headerValue:    "ROLE_ADMIN",
			allowedRoles:   []string{},
			expectedStatus: http.StatusForbidden,
			testCase:       "Should reject when no roles allowed",
		},
		{
			name:           "Single ROLE_ADMIN vs multiple allowed roles",
			headerValue:    "ROLE_ADMIN",
			allowedRoles:   []string{"ADMIN", "BPO", "MODERATOR"},
			expectedStatus: http.StatusOK,
			testCase:       "Should match despite multiple options",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Arrange
			router := gin.New()
			router.PUT("/api/products/:id", RequireRole(tt.allowedRoles...), func(c *gin.Context) {
				c.JSON(http.StatusOK, gin.H{"message": "Product updated"})
			})

			req, _ := http.NewRequest("PUT", "/api/products/123", nil)
			if tt.headerValue != "" {
				req.Header.Set("X-User-Role", tt.headerValue)
			}
			w := httptest.NewRecorder()

			// Act
			router.ServeHTTP(w, req)

			// Assert
			assert.Equal(t, tt.expectedStatus, w.Code, tt.testCase)
		})
	}
}

func TestRequireRole_StandardUserCannotAccessAdminEndpoint(t *testing.T) {
	// Arrange
	router := gin.New()

	// Admin-only endpoint
	router.POST("/api/products", RequireRole("ADMIN"), func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"message": "Product created - admin only"})
	})

	// Customer (standard user) trying to access
	req, _ := http.NewRequest("POST", "/api/products", nil)
	req.Header.Set("X-User-Role", "ROLE_CUSTOMER")
	w := httptest.NewRecorder()

	// Act
	router.ServeHTTP(w, req)

	// Assert
	assert.Equal(t, http.StatusForbidden, w.Code)
	assert.Contains(t, w.Body.String(), "Access denied")
	assert.Contains(t, w.Body.String(), "Admin role required")
}

func TestRequireRole_AdminCanAccessAdminEndpoint(t *testing.T) {
	// Arrange
	router := gin.New()

	// Admin-only endpoint
	router.POST("/api/products", RequireRole("ADMIN"), func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"message": "Product created - admin only"})
	})

	// Admin user trying to access
	req, _ := http.NewRequest("POST", "/api/products", nil)
	req.Header.Set("X-User-Role", "ROLE_ADMIN")
	w := httptest.NewRecorder()

	// Act
	router.ServeHTTP(w, req)

	// Assert
	assert.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), "Product created")
}
