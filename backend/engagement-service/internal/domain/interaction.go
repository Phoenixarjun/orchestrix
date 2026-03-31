package domain

import (
	"context"
	"time"
)

// Like represents a binary upvote on a product.
// We use a composite primary key to ensure uniqueness.
type Like struct {
	ProductID string    `gorm:"type:varchar(255);primaryKey" json:"product_id"`
	UserID    string    `gorm:"type:varchar(255);primaryKey" json:"user_id"`
	CreatedAt time.Time `gorm:"not null;default:current_timestamp" json:"created_at"`
}

// Favorite represents a user bookmarking a product to their personal list.
type Favorite struct {
	ProductID string    `gorm:"type:varchar(255);primaryKey" json:"product_id"`
	UserID    string    `gorm:"type:varchar(255);primaryKey" json:"user_id"`
	CreatedAt time.Time `gorm:"not null;default:current_timestamp" json:"created_at"`
}

// InteractionRepository handles the bulk PostgreSQL writes.
type InteractionRepository interface {
	SaveLike(ctx context.Context, like *Like) error
	RemoveLike(ctx context.Context, productID, userID string) error
	SaveFavorite(ctx context.Context, favorite *Favorite) error
	RemoveFavorite(ctx context.Context, productID, userID string) error
	HasUserLiked(ctx context.Context, productID, userID string) (bool, error)
}

// InteractionCache handles the high-throughput Redis write-behind logic.
type InteractionCache interface {
	IncrementLike(ctx context.Context, productID string) error
	DecrementLike(ctx context.Context, productID string) error
	IncrementShare(ctx context.Context, productID string) error
	GetTotalLikes(ctx context.Context, productID string) (int64, error)
	// FlushToDB is used by the background Cron worker
	GetPendingLikeSyncs(ctx context.Context) (map[string]int64, error) 
}

// InteractionService defines the business logic combining Cache and DB.
type InteractionService interface {
	SetLike(ctx context.Context, productID, userID string, state bool) error
	SetFavorite(ctx context.Context, productID, userID string, state bool) error
	ShareProduct(ctx context.Context, productID, userID string) error
	GetProductStats(ctx context.Context, productID string, userID string) (totalLikes int64, isLiked bool, err error)
}