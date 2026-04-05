package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// UserProfile holds enriched user data fetched from the User Service.
// It is NOT persisted in the engagement DB (gorm:"-" tag).
type UserProfile struct {
	AuthID          string `json:"auth_id"`
	Name            string `json:"name"`
	Email           string `json:"email"`
	ProfileImageURL string `json:"profile_image_url"`
}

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

	// Enriched field — populated at the service layer via User Service HTTP call, never stored in DB.
	User *UserProfile `gorm:"-" json:"user,omitempty"`
}

// CommentUpvote tracks who has upvoted which comment idempotently
type CommentUpvote struct {
	CommentID uuid.UUID `gorm:"type:uuid;primaryKey" json:"comment_id"`
	UserID    string    `gorm:"type:varchar(255);primaryKey" json:"user_id"`
	CreatedAt time.Time `gorm:"not null;default:current_timestamp" json:"created_at"`
}

// CommentReport represents a user moderation report submitted against a comment.
// The uniqueIndex on (user_id, comment_id) prevents spam: one report per user per comment.
type CommentReport struct {
	ID            uuid.UUID `gorm:"type:uuid;default:gen_random_uuid();primaryKey" json:"id"`
	CommentID     uuid.UUID `gorm:"type:uuid;uniqueIndex:idx_user_comment_report;not null" json:"comment_id"`
	UserID        string    `gorm:"type:varchar(255);uniqueIndex:idx_user_comment_report;not null" json:"user_id"`
	ReportMessage string    `gorm:"type:text;not null" json:"report_message"`
	IsReported    bool      `gorm:"default:true;not null" json:"is_reported"`
	Status        string    `gorm:"type:varchar(50);default:'PENDING';not null" json:"status"` // PENDING | REVIEWED | DISMISSED
	CreatedAt     time.Time `gorm:"not null;default:current_timestamp" json:"created_at"`
}

// CommentRepository defines the data-access contract (SOLID: Dependency Inversion)
type CommentRepository interface {
	Create(ctx context.Context, comment *Comment) error
	FindByID(ctx context.Context, id uuid.UUID) (*Comment, error)
	GetTopLevelByProduct(ctx context.Context, productID string, page CursorPagination) ([]Comment, error)
	GetRepliesByParent(ctx context.Context, parentID uuid.UUID, page CursorPagination) ([]Comment, error)
	IncrementReplyCount(ctx context.Context, parentID uuid.UUID) error
	SoftDelete(ctx context.Context, id uuid.UUID, obfContent string) error
	SaveUpvote(ctx context.Context, upvote *CommentUpvote) error
	IncrementUpvoteCount(ctx context.Context, commentID uuid.UUID) error
	SaveReport(ctx context.Context, report *CommentReport) error
	// FindExistingReport enables the service to check for a duplicate before inserting.
	FindExistingReport(ctx context.Context, commentID uuid.UUID, userID string) (*CommentReport, error)
}

// CommentService defines the business logic contract
type CommentService interface {
	AddComment(ctx context.Context, productID, userID, content string, parentID *uuid.UUID) (*Comment, error)
	GetProductComments(ctx context.Context, productID string, limit int, cursor *time.Time) ([]Comment, error)
	GetThread(ctx context.Context, parentID uuid.UUID, limit int, cursor *time.Time) ([]Comment, error)
	DeleteComment(ctx context.Context, commentID uuid.UUID, requesterID, requesterRole string) error
	UpvoteComment(ctx context.Context, commentID uuid.UUID, userID string) error
	ReportComment(ctx context.Context, commentID uuid.UUID, userID, message string) error
	Shutdown(ctx context.Context) error
}