package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// Comment represents the nested tree structure of product discussions.
type Comment struct {
	ID        uuid.UUID  `gorm:"type:uuid;default:gen_random_uuid();primaryKey" json:"id"`
	ProductID string     `gorm:"type:varchar(255);index;not null" json:"product_id"`
	UserID    string     `gorm:"type:varchar(255);index;not null" json:"user_id"`
	Content   string     `gorm:"type:text;not null" json:"content"`
	
	// TREE LOGIC:
	// ParentID is null for top-level comments. If it has a value, this is a reply.
	ParentID  *uuid.UUID `gorm:"type:uuid;index" json:"parent_id,omitempty"`
	// RootID points to the absolute top-level ancestor. 
	// This allows us to fetch an entire thread in ONE query without expensive SQL recursion.
	RootID    *uuid.UUID `gorm:"type:uuid;index" json:"root_id,omitempty"`
	
	// CACHED COUNTERS (Updated via background workers/Redis to avoid locking)
	ReplyCount  int `gorm:"default:0;not null" json:"reply_count"`
	UpvoteCount int `gorm:"default:0;not null" json:"upvote_count"`
	
	CreatedAt time.Time  `gorm:"index;not null;default:current_timestamp" json:"created_at"`
	UpdatedAt time.Time  `gorm:"autoUpdateTime" json:"updated_at"`
	
	// Soft Delete: If a user deletes a comment with replies, we don't delete the row, 
	// we just overwrite Content with "[Deleted]" and flag this.
	IsDeleted bool       `gorm:"default:false;not null" json:"is_deleted"`
}


// CommentRepository defines the data-access contract (SOLID: Dependency Inversion)
type CommentRepository interface {
	Create(ctx context.Context, comment *Comment) error
	FindByID(ctx context.Context, id uuid.UUID) (*Comment, error)
	GetTopLevelByProduct(ctx context.Context, productID string, page CursorPagination) ([]Comment, error)
	GetRepliesByParent(ctx context.Context, parentID uuid.UUID, page CursorPagination) ([]Comment, error)
	IncrementReplyCount(ctx context.Context, parentID uuid.UUID) error
	SoftDelete(ctx context.Context, id uuid.UUID, obfContent string) error
}

// CommentService defines the business logic contract
type CommentService interface {
	AddComment(ctx context.Context, productID, userID, content string, parentID *uuid.UUID) (*Comment, error)
	GetProductComments(ctx context.Context, productID string, limit int, cursor *time.Time) ([]Comment, error)
	GetThread(ctx context.Context, parentID uuid.UUID, limit int, cursor *time.Time) ([]Comment, error)
	DeleteComment(ctx context.Context, commentID uuid.UUID, userID string) error
}