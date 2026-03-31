package comment

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/orchestrix/engagement-service/internal/domain"
)

type commentHandler struct {
	service domain.CommentService
}

// NewCommentHandler wires the HTTP routes to the Service logic
func NewCommentHandler(r *gin.RouterGroup, service domain.CommentService, authMiddleware gin.HandlerFunc) {
	handler := &commentHandler{service: service}

	// Protected Routes (Must be logged in to comment, delete, upvote, or report)
	protected := r.Group("/comments").Use(authMiddleware)
	protected.POST("", handler.AddComment)
	protected.DELETE("/:comment_id", handler.DeleteComment)
	protected.POST("/:comment_id/upvote", handler.UpvoteComment)
	protected.POST("/:comment_id/report", handler.ReportComment)

	// Public Routes (Anyone can read comments)
	public := r.Group("")
	public.GET("/products/:product_id/comments", handler.GetProductComments)
	public.GET("/comments/:parent_id/replies", handler.GetThread)
}

type addCommentRequest struct {
	ProductID string  `json:"product_id" binding:"required"`
	Content   string  `json:"content" binding:"required,max=2000"`
	ParentID  *string `json:"parent_id,omitempty"` // Optional: If provided, it's a reply
}

func (h *commentHandler) AddComment(c *gin.Context) {
	var req addCommentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request payload"})
		return
	}

	userID := c.GetString("userID")

	// Safely parse the ParentUUID if it was provided
	var parentUUID *uuid.UUID
	if req.ParentID != nil && *req.ParentID != "" {
		parsed, err := uuid.Parse(*req.ParentID)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid parent_id format"})
			return
		}
		parentUUID = &parsed
	}

	comment, err := h.service.AddComment(c.Request.Context(), req.ProductID, userID, req.Content, parentUUID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"message": "Comment added successfully", "data": comment})
}

func (h *commentHandler) GetProductComments(c *gin.Context) {
	productID := c.Param("product_id")
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))

	var cursor *time.Time
	if cursorStr := c.Query("cursor"); cursorStr != "" {
		parsedTime, err := time.Parse(time.RFC3339Nano, cursorStr)
		if err == nil {
			cursor = &parsedTime
		}
	}

	comments, err := h.service.GetProductComments(c.Request.Context(), productID, limit, cursor)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch comments"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": comments})
}

func (h *commentHandler) GetThread(c *gin.Context) {
	parentIDStr := c.Param("parent_id")
	parentUUID, err := uuid.Parse(parentIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid parent_id"})
		return
	}

	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))

	var cursor *time.Time
	if cursorStr := c.Query("cursor"); cursorStr != "" {
		parsedTime, err := time.Parse(time.RFC3339Nano, cursorStr)
		if err == nil {
			cursor = &parsedTime
		}
	}

	replies, err := h.service.GetThread(c.Request.Context(), parentUUID, limit, cursor)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch thread"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": replies})
}

func (h *commentHandler) DeleteComment(c *gin.Context) {
	commentIDStr := c.Param("comment_id")
	commentUUID, err := uuid.Parse(commentIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid comment_id"})
		return
	}

	// The Handler reads both headers and passes them to the Service.
	// The Service owns the RBAC logic; the Handler is a thin pass-through.
	requesterID := c.GetString("userID")
	requesterRole := c.GetString("userRole") // Set by RequireAuth middleware from X-User-Role header

	err = h.service.DeleteComment(c.Request.Context(), commentUUID, requesterID, requesterRole)
	if err != nil {
		errMsg := err.Error()
		if strings.Contains(errMsg, "forbidden") {
			c.JSON(http.StatusForbidden, gin.H{"error": errMsg})
			return
		}
		if errMsg == "comment not found" {
			c.JSON(http.StatusNotFound, gin.H{"error": errMsg})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error: " + errMsg})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Comment deleted successfully"})
}

func (h *commentHandler) UpvoteComment(c *gin.Context) {
	commentIDStr := c.Param("comment_id")
	commentUUID, err := uuid.Parse(commentIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid comment_id"})
		return
	}

	userID := c.GetString("userID")

	err = h.service.UpvoteComment(c.Request.Context(), commentUUID, userID)
	if err != nil {
		if err.Error() == "comment not found" {
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to upvote comment"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Comment upvoted successfully"})
}

type reportCommentRequest struct {
	Message string `json:"message" binding:"required,max=1000"`
}

func (h *commentHandler) ReportComment(c *gin.Context) {
	commentIDStr := c.Param("comment_id")
	commentUUID, err := uuid.Parse(commentIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid comment_id"})
		return
	}

	var req reportCommentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "A report message is required"})
		return
	}

	userID := c.GetString("userID")

	err = h.service.ReportComment(c.Request.Context(), commentUUID, userID, req.Message)
	if err != nil {
		if err.Error() == "comment not found" {
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to submit report"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Report submitted. Thank you for helping keep our community safe."})
}