package comment

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/orchestrix/engagement-service/internal/domain"
	"gorm.io/gorm"
)

type commentRepository struct {
	db *gorm.DB
}

// NewCommentRepository injects the GORM database into our repository
func NewCommentRepository(db *gorm.DB) domain.CommentRepository {
	return &commentRepository{db: db}
}

// Create inserts a new comment into the database
func (r *commentRepository) Create(ctx context.Context, comment *domain.Comment) error {
	// .WithContext passes the request timeout/trace down to the Postgres driver
	return r.db.WithContext(ctx).Create(comment).Error
}

// FindByID retrieves a single comment
func (r *commentRepository) FindByID(ctx context.Context, id uuid.UUID) (*domain.Comment, error) {
	var comment domain.Comment
	err := r.db.WithContext(ctx).Where("id = ?", id).First(&comment).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil // Return nil safely if not found
		}
		return nil, err
	}
	return &comment, nil
}

// GetTopLevelByProduct fetches the root comments for a product using Cursor Pagination
func (r *commentRepository) GetTopLevelByProduct(ctx context.Context, productID string, page domain.CursorPagination) ([]domain.Comment, error) {
	var comments []domain.Comment

	// Base query: Only get top-level comments (ParentID is NULL) for this product
	query := r.db.WithContext(ctx).
		Where("product_id = ? AND parent_id IS NULL", productID).
		Order("created_at DESC"). // Newest first
		Limit(page.Limit)

	// CURSOR LOGIC: If a cursor is provided, only fetch comments older than that timestamp.
	// This uses the B-Tree index on created_at and is O(1) fast, unlike OFFSET which is O(N).
	if page.Cursor != nil {
		query = query.Where("created_at < ?", *page.Cursor)
	}

	err := query.Find(&comments).Error
	return comments, err
}

// GetRepliesByParent fetches the direct children of a specific comment
func (r *commentRepository) GetRepliesByParent(ctx context.Context, parentID uuid.UUID, page domain.CursorPagination) ([]domain.Comment, error) {
	var comments []domain.Comment

	query := r.db.WithContext(ctx).
		Where("parent_id = ?", parentID).
		Order("created_at ASC"). // Oldest first (chronological for replies looks better)
		Limit(page.Limit)

	// For replies going forward in time, we fetch rows created AFTER the cursor
	if page.Cursor != nil {
		query = query.Where("created_at > ?", *page.Cursor)
	}

	err := query.Find(&comments).Error
	return comments, err
}

// IncrementReplyCount atomically updates the counter without fetching the row first
func (r *commentRepository) IncrementReplyCount(ctx context.Context, parentID uuid.UUID) error {
	// UPDATE comments SET reply_count = reply_count + 1 WHERE id = ?
	// This prevents race conditions if 100 users reply at the exact same time.
	return r.db.WithContext(ctx).
		Model(&domain.Comment{}).
		Where("id = ?", parentID).
		UpdateColumn("reply_count", gorm.Expr("reply_count + ?", 1)).Error
}

// SoftDelete marks a comment as deleted and overwrites the content
func (r *commentRepository) SoftDelete(ctx context.Context, id uuid.UUID, obfContent string) error {
	return r.db.WithContext(ctx).
		Model(&domain.Comment{}).
		Where("id = ?", id).
		Updates(map[string]interface{}{
			"is_deleted": true,
			"content":    obfContent,
		}).Error
}

func (r *commentRepository) SaveUpvote(ctx context.Context, upvote *domain.CommentUpvote) error {
	return r.db.WithContext(ctx).Create(upvote).Error
}

func (r *commentRepository) IncrementUpvoteCount(ctx context.Context, commentID uuid.UUID) error {
	return r.db.WithContext(ctx).
		Model(&domain.Comment{}).
		Where("id = ?", commentID).
		UpdateColumn("upvote_count", gorm.Expr("upvote_count + ?", 1)).Error
}

func (r *commentRepository) SaveReport(ctx context.Context, report *domain.CommentReport) error {
	return r.db.WithContext(ctx).Create(report).Error
}

// FindExistingReport returns the report if a user has already reported this comment, or nil if not.
func (r *commentRepository) FindExistingReport(ctx context.Context, commentID uuid.UUID, userID string) (*domain.CommentReport, error) {
	var report domain.CommentReport
	err := r.db.WithContext(ctx).
		Where("comment_id = ? AND user_id = ?", commentID, userID).
		First(&report).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}
	return &report, nil
}