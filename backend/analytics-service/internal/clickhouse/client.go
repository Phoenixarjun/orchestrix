package clickhouse

import (
	"context"
	"fmt"
	"log"
	"time"

	"github.com/ClickHouse/clickhouse-go/v2"
	"github.com/ClickHouse/clickhouse-go/v2/lib/driver"
)

var Conn driver.Conn

func InitDB(addr, user, password, dbName string) error {
	var err error
	Conn, err = clickhouse.Open(&clickhouse.Options{
		Addr: []string{addr},
		Auth: clickhouse.Auth{
			Database: dbName,
			Username: user,
			Password: password,
		},
		Settings:    clickhouse.Settings{"max_execution_time": 60},
		Compression: &clickhouse.Compression{Method: clickhouse.CompressionLZ4},
		DialTimeout: time.Second * 5,
	})

	if err != nil {
		return err
	}
	if err := Conn.Ping(context.Background()); err != nil {
		return err
	}

	log.Println("✅ Connected to ClickHouse successfully")
	return createTables()
}

func createTables() error {
	ctx := context.Background()

	// 1. FACT TABLE: Order Items (Denormalized for speed)
	// We flatten the OrderCreatedEvent so each item is its own row.
	orderItemsQuery := `
	CREATE TABLE IF NOT EXISTS fact_order_items (
		order_id String,
		customer_id String,
		product_id String,
		quantity Int32,
		price_at_purchase Float64,
		total_amount Float64,
		created_at DateTime
	) ENGINE = MergeTree()
	PARTITION BY toYYYYMM(created_at)
	ORDER BY (created_at, order_id, product_id);
	`
	if err := Conn.Exec(ctx, orderItemsQuery); err != nil {
		return fmt.Errorf("failed to create fact_order_items: %w", err)
	}

	// 2. FACT TABLE: Saga Results
	// We store the success/failure of the order here.
	sagaResultsQuery := `
	CREATE TABLE IF NOT EXISTS fact_saga_results (
		order_id String,
		saga_status String,
		message String,
		resolved_at DateTime
	) ENGINE = MergeTree()
	PARTITION BY toYYYYMM(resolved_at)
	ORDER BY (resolved_at, saga_status);
	`
	if err := Conn.Exec(ctx, sagaResultsQuery); err != nil {
		return fmt.Errorf("failed to create fact_saga_results: %w", err)
	}

	// 3. DIMENSION TABLE: Products
	// Uses ReplacingMergeTree to handle PRODUCT_UPDATED events (keeps latest version)
	productTableQuery := `
	CREATE TABLE IF NOT EXISTS dim_products (
		product_id String,
		name String,
		brand String,
		category String,
		price Float64,
		updated_at DateTime
	) ENGINE = ReplacingMergeTree(updated_at)
	ORDER BY product_id;
	`
	if err := Conn.Exec(ctx, productTableQuery); err != nil {
		return fmt.Errorf("failed to create dim_products: %w", err)
	}

	log.Println("✅ ClickHouse schema initialized")
	return nil
}
