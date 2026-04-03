package main

import (
	"log"
	"os"

	"orchestrix-analytics/internal/clickhouse"
	"orchestrix-analytics/internal/consumer"

	"github.com/joho/godotenv"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found, using system environment variables")
	}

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

	// Keep main thread alive
	log.Println("🚀 Analytics service running. Press Ctrl+C to stop.")
	select {}
}
