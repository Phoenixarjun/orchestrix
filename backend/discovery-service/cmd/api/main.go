package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"github.com/orchestrix/discovery-service/internal/handlers"
	"github.com/orchestrix/discovery-service/internal/messaging"
	"github.com/orchestrix/discovery-service/pkg/db"
	ginprometheus "github.com/zsais/go-gin-prometheus"
)

func main() {
	// 1. Load the .env file
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found, relying on environment variables")
	}

	// 2. Get the port, default to 9002 if missing
	port := os.Getenv("PORT")
	if port == "" {
		port = "9011"
	}

	// 3. Connect to Databases (MongoDB & Valkey)
	db.ConnectDB()
	db.ConnectRedis()

	// 4. Initialize Kafka / Redpanda Producer
	kafkaBroker := os.Getenv("KAFKA_BROKER")
	if kafkaBroker == "" {
		kafkaBroker = "localhost:9092" // Default for local docker-compose
	}

	kafkaProducer := messaging.NewKafkaProducer(kafkaBroker, "product-events")

	// Inject the producer and cache client into our handlers
	handlers.Producer = kafkaProducer
	handlers.InitCache() // Initializes the Redis interface

	// 5. Setup Gin Router
	router := gin.Default()

	p := ginprometheus.NewPrometheus("discovery-service")
	p.Use(router)

	router.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{"status": "Discovery Service is alive"})
	})

	api := router.Group("/api/products")
	{
		// PUBLIC ROUTES (Customers browsing)
		api.GET("", handlers.GetProducts)
		api.GET("/:id", handlers.GetProductByID)

		// PROTECTED ROUTES (Admin & BPO Operations)
		adminOnly := api.Group("")
		adminOnly.Use(handlers.RequireRole("ADMIN"))
		{
			adminOnly.POST("", handlers.CreateProduct)
			adminOnly.PUT("/:id", handlers.UpdateProduct)
			adminOnly.DELETE("/:id", handlers.DeleteProduct)
		}
	}

	// 6. Configure the HTTP Server
	srv := &http.Server{
		Addr:    ":" + port,
		Handler: router,
	}

	// Run the server in a goroutine so it doesn't block the graceful shutdown handler below
	go func() {
		log.Printf("Starting discovery service on port %s", port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Failed to listen and serve: %v\n", err)
		}
	}()

	// Wait for interrupt signal to gracefully shutdown the server with a 5-second timeout
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("Shutting down Discovery Service...")

	// Create a deadline to wait for active requests to finish
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := srv.Shutdown(ctx); err != nil {
		log.Fatalf("Server forced to shutdown: %v", err)
	}

	// Clean up Kafka & Redis connections
	if err := kafkaProducer.Close(); err != nil {
		log.Printf("Failed to close Kafka producer gracefully: %v", err)
	}
	if db.RedisClient != nil {
		db.RedisClient.Close()
	}

	log.Println("Discovery Service gracefully stopped.")
}
