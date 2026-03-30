package cache

import (
	"context"
	"fmt"
	"log"
	"strconv"

	"github.com/orchestrix/engagement-service/internal/config"
	"github.com/orchestrix/engagement-service/internal/domain"
	"github.com/redis/go-redis/v9"
)

const (
	pendingSyncSetKey = "sync:pending_products"
)

type redisInteractionCache struct {
	client *redis.Client
}

// NewRedisClient initializes the Redis/Valkey connection pool
func NewRedisClient(cfg *config.Config) *redis.Client {
	client := redis.NewClient(&redis.Options{
		Addr:     cfg.RedisAddr,
		Password: cfg.RedisPassword,
		DB:       0, // Default DB
		PoolSize: 100, // Handle high concurrent cache hits
	})

	if err := client.Ping(context.Background()).Err(); err != nil {
		log.Fatalf("CRITICAL: Failed to connect to Valkey/Redis: %v", err)
	}

	log.Println("✅ Successfully connected to Valkey (Redis) Cache!")
	return client
}

// NewInteractionCache creates a new domain.InteractionCache implementation
func NewInteractionCache(client *redis.Client) domain.InteractionCache {
	return &redisInteractionCache{client: client}
}

// IncrementLike atomically increments the like count and flags the product for DB sync
func (c *redisInteractionCache) IncrementLike(ctx context.Context, productID string) error {
	likeKey := fmt.Sprintf("product:%s:likes", productID)
	
	// Use a Pipeline to execute both commands atomically (saves network latency)
	pipe := c.client.Pipeline()
	pipe.Incr(ctx, likeKey)
	pipe.SAdd(ctx, pendingSyncSetKey, productID)
	_, err := pipe.Exec(ctx)
	
	return err
}

func (c *redisInteractionCache) DecrementLike(ctx context.Context, productID string) error {
	likeKey := fmt.Sprintf("product:%s:likes", productID)
	
	pipe := c.client.Pipeline()
	pipe.Decr(ctx, likeKey)
	pipe.SAdd(ctx, pendingSyncSetKey, productID)
	_, err := pipe.Exec(ctx)
	
	return err
}

// IncrementShare atomically increments the share count. Shares are strictly analytics, so we might not need to sync them to Postgres yet.
func (c *redisInteractionCache) IncrementShare(ctx context.Context, productID string) error {
	shareKey := fmt.Sprintf("product:%s:shares", productID)
	return c.client.Incr(ctx, shareKey).Err()
}

func (c *redisInteractionCache) GetTotalLikes(ctx context.Context, productID string) (int64, error) {
	likeKey := fmt.Sprintf("product:%s:likes", productID)
	val, err := c.client.Get(ctx, likeKey).Int64()
	if err == redis.Nil {
		return 0, nil // Key doesn't exist, meaning 0 likes
	}
	return val, err
}

// GetPendingLikeSyncs is used by the Cron Worker to fetch all pending updates
func (c *redisInteractionCache) GetPendingLikeSyncs(ctx context.Context) (map[string]int64, error) {
	// 1. Get all product IDs that have pending updates
	productIDs, err := c.client.SMembers(ctx, pendingSyncSetKey).Result()
	if err != nil {
		return nil, err
	}

	syncMap := make(map[string]int64)
	if len(productIDs) == 0 {
		return syncMap, nil
	}

	// 2. Fetch the current cached totals for those products
	for _, pid := range productIDs {
		likeKey := fmt.Sprintf("product:%s:likes", pid)
		valStr, err := c.client.Get(ctx, likeKey).Result()
		if err == nil {
			val, _ := strconv.ParseInt(valStr, 10, 64)
			syncMap[pid] = val
		}
	}

	// 3. Clear the pending set so we don't sync them again until they change
	c.client.Del(ctx, pendingSyncSetKey)

	return syncMap, nil
}