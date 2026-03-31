package database

import (
	"fmt"
	"log"
	"time"

	"github.com/orchestrix/engagement-service/internal/config"
	"github.com/orchestrix/engagement-service/internal/domain"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// NewPostgresDB initializes and returns a FAANG-grade GORM database instance
func NewPostgresDB(cfg *config.Config) *gorm.DB {
	dsn := fmt.Sprintf("host=%s user=%s password=%s dbname=%s port=%s sslmode=%s TimeZone=UTC",
		cfg.DBHost, cfg.DBUser, cfg.DBPassword, cfg.DBName, cfg.DBPort, cfg.DBSSLMode)

	// Configure GORM logger based on GinMode
	logLevel := logger.Silent
	if cfg.GinMode == "debug" {
		logLevel = logger.Info
	}

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logLevel),
	})
	if err != nil {
		log.Fatalf("CRITICAL: Failed to connect to PostgreSQL: %v", err)
	}

	// ---------------------------------------------------------
	// CONNECTION POOLING (Crucial for high concurrency)
	// ---------------------------------------------------------
	sqlDB, err := db.DB()
	if err != nil {
		log.Fatalf("CRITICAL: Failed to get generic database object: %v", err)
	}

	sqlDB.SetMaxIdleConns(10)                  // Keep 10 connections warm
	sqlDB.SetMaxOpenConns(100)                 // Max 100 simultaneous connections
	sqlDB.SetConnMaxLifetime(time.Hour)        // Recycle connections every hour

	// ---------------------------------------------------------
	// AUTO-MIGRATION
	// ---------------------------------------------------------
	err = db.AutoMigrate(
		&domain.Comment{},
		&domain.Like{},
		&domain.Favorite{},
		&domain.CommentUpvote{},
		&domain.CommentReport{}, // Moderation reports pipeline
	)
	if err != nil {
		log.Fatalf("CRITICAL: Failed to run database migrations: %v", err)
	}

	log.Println("✅ Successfully connected to PostgreSQL & migrated schemas!")
	return db
}