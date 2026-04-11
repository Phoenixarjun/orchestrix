package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"orchestrix-analytics/internal/clickhouse"
	"orchestrix-analytics/internal/consumer"
	"orchestrix-analytics/internal/tracing"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	ginprometheus "github.com/zsais/go-gin-prometheus"
	"go.opentelemetry.io/contrib/instrumentation/github.com/gin-gonic/gin/otelgin"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found, using system environment variables")
	}

	// 0. Initialize Tracing
	tracing.InitTracing("analytics-service")

	// 1. Connect to ClickHouse
	clickhouseAddr := os.Getenv("CLICKHOUSE_ADDR")
	if err := clickhouse.InitDB(
		clickhouseAddr,
		os.Getenv("CLICKHOUSE_USER"),
		os.Getenv("CLICKHOUSE_PASSWORD"),
		os.Getenv("CLICKHOUSE_DB"),
	); err != nil {
		log.Fatalf("Failed to connect to ClickHouse: %v", err)
	}

	brokerURL := os.Getenv("KAFKA_BROKER")

	// 2. Start Kafka Consumers in background goroutines
	go consumer.StartOrderConsumer(brokerURL)
	go consumer.StartSagaResultConsumer(brokerURL)
	go consumer.StartProductConsumer(brokerURL)

	// 3. Start HTTP server for /metrics endpoint
	port := os.Getenv("METRICS_PORT")
	if port == "" {
		port = "9010"
	}

	router := gin.Default()
	router.Use(otelgin.Middleware("analytics-service"))
	p := ginprometheus.NewPrometheus("analytics-service")
	p.Use(router)

	router.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "Analytics Service is alive"})
	})

	srv := &http.Server{
		Addr:    ":" + port,
		Handler: router,
	}

	go func() {
		log.Printf("🚀 Analytics metrics server running on port %s", port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Failed to start metrics server: %v", err)
		}
	}()

	// 4. Wait for interrupt signal
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Println("Shutting down Analytics Service...")
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := srv.Shutdown(ctx); err != nil {
		log.Fatalf("Server forced to shutdown: %v", err)
	}

	log.Println("Analytics Service gracefully stopped.")
}
