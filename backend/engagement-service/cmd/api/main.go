package main

import (
	"log"

	"github.com/orchestrix/engagement-service/internal/comment"
	"github.com/orchestrix/engagement-service/internal/config"
	"github.com/orchestrix/engagement-service/internal/infrastructure/broker"
	"github.com/orchestrix/engagement-service/internal/infrastructure/cache"
	"github.com/orchestrix/engagement-service/internal/infrastructure/database"
	"github.com/orchestrix/engagement-service/internal/interaction"
	"github.com/orchestrix/engagement-service/internal/server"
	"github.com/orchestrix/engagement-service/internal/tracing"
	"github.com/orchestrix/engagement-service/internal/worker"
)

func main() {
	log.Println("Bootstrapping Engagement Service...")

	// 0. Initialize Tracing
	tracing.InitTracing("engagement-service")

	// 1. Load Config
	cfg := config.LoadConfig()

	// 2. Initialize Infrastructure (DB, Cache, Kafka)
	db := database.NewPostgresDB(cfg)
	redisClient := cache.NewRedisClient(cfg)
	kafkaPublisher := broker.NewKafkaPublisher(cfg)
	defer kafkaPublisher.Close() // Ensure Kafka flushes messages on shutdown

	// 3. Initialize Repositories (Data Layer)
	commentRepo := comment.NewCommentRepository(db)
	interactionRepo := interaction.NewInteractionRepository(db)
	interactionCache := cache.NewInteractionCache(redisClient)

	// 4. Initialize Services (Business Logic Layer)
	commentSvc := comment.NewCommentService(commentRepo, kafkaPublisher)
	interactionSvc := interaction.NewInteractionService(interactionRepo, interactionCache, kafkaPublisher)

	// 5. Start Background Workers (The CQRS Redis->Postgres Sync)
	syncWorker := worker.NewSyncWorker(interactionCache, db)
	syncWorker.Start()
	defer syncWorker.Stop()

	// 6. Initialize & Start HTTP Server
	srv := server.NewServer(cfg, commentSvc, interactionSvc)
	srv.Run()
}
