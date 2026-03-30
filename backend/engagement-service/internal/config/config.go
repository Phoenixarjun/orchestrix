package config

import (
	"log"
	"os"

	"github.com/joho/godotenv"
)

type Config struct {
	Port          string
	GinMode       string
	DBHost        string
	DBUser        string
	DBPassword    string
	DBName        string
	DBPort        string
	DBSSLMode     string
	RedisAddr     string
	RedisPassword string
	KafkaBrokers  string
}

// LoadConfig reads configuration from file or environment variables.
func LoadConfig() *Config {
	// We ignore the error here because in production (Docker/K8s), 
	// env vars are injected directly, and .env file won't exist.
	_ = godotenv.Load()

	config := &Config{
		Port:          getEnv("PORT", "9009"),
		GinMode:       getEnv("GIN_MODE", "debug"),
		DBHost:        getEnv("DB_HOST", "localhost"),
		DBUser:        getEnv("DB_USER", "engagement_admin"),
		DBPassword:    getEnv("DB_PASSWORD", "engagement_password"),
		DBName:        getEnv("DB_NAME", "engagement_db"),
		DBPort:        getEnv("DB_PORT", "5440"),
		DBSSLMode:     getEnv("DB_SSLMODE", "disable"),
		RedisAddr:     getEnv("REDIS_ADDR", "localhost:6383"),
		RedisPassword: getEnv("REDIS_PASSWORD", ""),
		KafkaBrokers:  getEnv("KAFKA_BROKERS", "localhost:9092"),
	}

	// Fail-Fast: Ensure critical DB config exists
	if config.DBUser == "" || config.DBPassword == "" {
		log.Fatal("CRITICAL: Database credentials are missing from environment")
	}

	return config
}

// getEnv fetches the env var or returns a fallback default
func getEnv(key, fallback string) string {
	if value, exists := os.LookupEnv(key); exists {
		return value
	}
	return fallback
}