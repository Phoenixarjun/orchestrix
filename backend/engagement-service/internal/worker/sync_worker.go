package worker

import (
	"context"
	"log"
	"time"

	"github.com/orchestrix/engagement-service/internal/domain"
	"gorm.io/gorm"
)

type SyncWorker struct {
	cache  domain.InteractionCache
	db     *gorm.DB
	ticker *time.Ticker
	ctx    context.Context
	cancel context.CancelFunc
}

func NewSyncWorker(cache domain.InteractionCache, db *gorm.DB) *SyncWorker {
	ctx, cancel := context.WithCancel(context.Background())
	return &SyncWorker{
		cache:  cache,
		db:     db,
		ticker: time.NewTicker(5 * time.Minute), // Run every 5 minutes
		ctx:    ctx,
		cancel: cancel,
	}
}

func (w *SyncWorker) Start() {
	go func() {
		log.Println("⚙️ Background Sync Worker started (Redis -> Postgres)")
		for {
			select {
			case <-w.ticker.C:
				w.syncLikes()
			case <-w.ctx.Done():
				w.ticker.Stop()
				return
			}
		}
	}()
}

func (w *SyncWorker) Stop() {
	w.cancel() // Signals all ongoing operations in syncLikes to halt if possible
	log.Println("⚙️ Background Sync Worker stopped")
}

func (w *SyncWorker) syncLikes() {
	// 1. Pull the pending totals from Redis
	pendingSyncs, err := w.cache.GetPendingLikeSyncs(w.ctx)
	if err != nil {
		log.Printf("ERROR: Failed to fetch pending syncs from Redis: %v", err)
		return
	}

	if len(pendingSyncs) == 0 {
		return // Nothing to do
	}

	log.Printf("⚙️ Syncing %d products' likes from Redis to Postgres...", len(pendingSyncs))

	// 2. We use a Postgres Transaction so if something fails mid-way, it rolls back
	// We pass the worker's Context to the DB transaction to ensure it respects graceful shutdown
	err = w.db.WithContext(w.ctx).Transaction(func(tx *gorm.DB) error {
		for productID, totalLikes := range pendingSyncs {
			
			// Upsert logic (if product doesn't exist in a hypothetical ProductStats table, create it)
			// Note: For true distributed safety, we are executing raw SQL to ensure atomicity
			err := tx.Exec(`
				INSERT INTO product_stats (product_id, total_likes, updated_at) 
				VALUES (?, ?, NOW()) 
				ON CONFLICT (product_id) 
				DO UPDATE SET total_likes = EXCLUDED.total_likes, updated_at = NOW()
			`, productID, totalLikes).Error
			
			if err != nil {
				return err
			}
		}
		return nil
	})

	if err != nil {
		log.Printf("CRITICAL: Failed to flush Redis likes to Postgres: %v", err)
	} else {
		log.Printf("✅ Successfully synced likes to Postgres")
	}
}