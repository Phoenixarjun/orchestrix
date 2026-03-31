package interaction

import (
	"context"
	"errors"

	"github.com/orchestrix/engagement-service/internal/domain"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type interactionRepository struct {
	db *gorm.DB
}

// NewInteractionRepository injects the database dependency
func NewInteractionRepository(db *gorm.DB) domain.InteractionRepository {
	return &interactionRepository{db: db}
}

// SaveLike inserts a like. If the user already liked it, it silently ignores it (Idempotent).
func (r *interactionRepository) SaveLike(ctx context.Context, like *domain.Like) error {
	return r.db.WithContext(ctx).
		Clauses(clause.OnConflict{
			DoNothing: true, // Prevents "duplicate key value" SQL errors
		}).
		Create(like).Error
}

// RemoveLike deletes the record matching the composite key.
func (r *interactionRepository) RemoveLike(ctx context.Context, productID, userID string) error {
	return r.db.WithContext(ctx).
		Where("product_id = ? AND user_id = ?", productID, userID).
		Delete(&domain.Like{}).Error
}

// SaveFavorite inserts a favorite bookmark idempotently.
func (r *interactionRepository) SaveFavorite(ctx context.Context, favorite *domain.Favorite) error {
	return r.db.WithContext(ctx).
		Clauses(clause.OnConflict{
			DoNothing: true,
		}).
		Create(favorite).Error
}

// RemoveFavorite removes the bookmark.
func (r *interactionRepository) RemoveFavorite(ctx context.Context, productID, userID string) error {
	return r.db.WithContext(ctx).
		Where("product_id = ? AND user_id = ?", productID, userID).
		Delete(&domain.Favorite{}).Error
}

// HasUserLiked is a fast existence check using COUNT
func (r *interactionRepository) HasUserLiked(ctx context.Context, productID, userID string) (bool, error) {
	var count int64
	err := r.db.WithContext(ctx).
		Model(&domain.Like{}).
		Where("product_id = ? AND user_id = ?", productID, userID).
		Count(&count).Error

	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return false, err
	}
	
	return count > 0, nil
}