package db

import (
	"context"
	"log"
	"os"
	"time"

	"github.com/redis/go-redis/v9"
)

var RedisClient *redis.Client

// ConnectRedis initializes the Valkey/Redis connection
func ConnectRedis() {
	redisHost := os.Getenv("REDIS_HOST")
	if redisHost == "" {
		redisHost = "localhost:6379" // Fallback for local dev
	}

	// Initialize the client with FAANG-level connection pooling
	client := redis.NewClient(&redis.Options{
		Addr:         redisHost,
		Password:     "", // No password for local dev
		DB:           0,  // Default DB
		PoolSize:     100, // Handle up to 100 concurrent connections
		MinIdleConns: 10,  // Keep 10 connections alive at all times to reduce latency
		DialTimeout:  5 * time.Second,
		ReadTimeout:  3 * time.Second,
		WriteTimeout: 3 * time.Second,
	})

	// Ping the cache to ensure it's alive
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	_, err := client.Ping(ctx).Result()
	if err != nil {
		// We use log.Printf instead of log.Fatalf because we want the app to SURVIVE
		// even if the cache is down (Graceful Degradation).
		log.Printf("⚠️ Warning: Could not connect to Valkey/Redis: %v. App will bypass cache.", err)
	} else {
		log.Println("✅ Successfully connected to Valkey (Redis) Cache!")
		RedisClient = client
	}
}