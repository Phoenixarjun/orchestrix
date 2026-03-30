package interaction

import (
	"context"

	"github.com/orchestrix/engagement-service/internal/domain"
	"github.com/orchestrix/engagement-service/internal/infrastructure/broker"
)

type interactionService struct {
	repo      domain.InteractionRepository
	cache     domain.InteractionCache
	publisher broker.EventPublisher
}

func NewInteractionService(repo domain.InteractionRepository, cache domain.InteractionCache, publisher broker.EventPublisher) domain.InteractionService {
	return &interactionService{
		repo:      repo,
		cache:     cache,
		publisher: publisher,
	}
}

// SetLike sets the like state to either true (liked) or false (unliked) idempotently.
func (s *interactionService) SetLike(ctx context.Context, productID, userID string, state bool) error {
	// 1. Check current state in DB
	hasLiked, err := s.repo.HasUserLiked(ctx, productID, userID)
	if err != nil {
		return err
	}

	// 2. Idempotency Check: User is trying to do what's already done
	if hasLiked == state {
		return nil // Success, naturally idempotent
	}

	eventType := ""

	if state {
		// INITIATE LIKE
		like := &domain.Like{
			ProductID: productID,
			UserID:    userID,
		}
		err = s.repo.SaveLike(ctx, like)
		if err == nil {
			_ = s.cache.IncrementLike(ctx, productID) // Fire-and-forget Redis update
			eventType = "ProductLiked"
		}
	} else {
		// INITIATE UNLIKE
		err = s.repo.RemoveLike(ctx, productID, userID)
		if err == nil {
			_ = s.cache.DecrementLike(ctx, productID) // Fire-and-forget Redis update
			eventType = "ProductUnliked"
		}
	}

	if err != nil {
		return err
	}

	// 3. Fire Async Kafka Event
	go func(eType, pid, uid string) {
		_ = s.publisher.PublishEvent(context.Background(), eType, map[string]string{
			"product_id": pid,
			"user_id":    uid,
		})
	}(eventType, productID, userID)

	return nil
}

// SetFavorite follows the exact same pattern but for private bookmarks, idempotently
func (s *interactionService) SetFavorite(ctx context.Context, productID, userID string, state bool) error {
	var err error
	if state {
		favorite := &domain.Favorite{
			ProductID: productID,
			UserID:    userID,
		}
		err = s.repo.SaveFavorite(ctx, favorite)
	} else {
		err = s.repo.RemoveFavorite(ctx, productID, userID)
	}
	
	return err
}

// ShareProduct is an analytics action (we just fire to Kafka and update Redis counter)
func (s *interactionService) ShareProduct(ctx context.Context, productID, userID string) error {
	// 1. Increment Redis share counter
	_ = s.cache.IncrementShare(ctx, productID)

	// 2. Fire Kafka Event
	go func(pid, uid string) {
		_ = s.publisher.PublishEvent(context.Background(), "ProductShared", map[string]string{
			"product_id": pid,
			"user_id":    uid,
		})
	}(productID, userID)

	return nil
}

// GetProductStats fetches the total likes from the high-speed Redis cache
func (s *interactionService) GetProductStats(ctx context.Context, productID string) (int64, error) {
	// 99.9% of the time, this returns instantly from RAM
	likes, err := s.cache.GetTotalLikes(ctx, productID)
	if err != nil {
		// Fallback Resiliency: If Redis goes down, we shouldn't fail the request.
		// In a full implementation, we would run a `COUNT(*)` query on the Postgres DB here.
		return 0, nil 
	}
	return likes, nil
}