package server

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/orchestrix/engagement-service/internal/comment"
	"github.com/orchestrix/engagement-service/internal/config"
	"github.com/orchestrix/engagement-service/internal/domain"
	"github.com/orchestrix/engagement-service/internal/interaction"
	"github.com/orchestrix/engagement-service/internal/middleware"
	ginprometheus "github.com/zsais/go-gin-prometheus"
	"go.opentelemetry.io/contrib/instrumentation/github.com/gin-gonic/gin/otelgin"
)

type Server struct {
	engine     *gin.Engine
	cfg        *config.Config
	commentSvc domain.CommentService
}

// NewServer wires up the HTTP routes and injects the services
func NewServer(
	cfg *config.Config,
	commentSvc domain.CommentService,
	interactionSvc domain.InteractionService,
) *Server {
	gin.SetMode(cfg.GinMode)
	engine := gin.Default()
	engine.Use(otelgin.Middleware("engagement-service"))

	p := ginprometheus.NewPrometheus("engagement-service")
	p.Use(engine)

	// API Gateway routes requests to this prefix
	v1 := engine.Group("/api/v1/engagement")

	// Middlewares
	authRequired := middleware.RequireAuth()

	// Wire up the Domain Handlers
	comment.NewCommentHandler(v1, commentSvc, authRequired)
	interaction.NewInteractionHandler(v1, interactionSvc, authRequired, middleware.OptionalAuth())

	// Healthcheck Endpoint
	engine.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status":  "online",
			"service": "engagement-service",
		})
	})

	return &Server{
		engine:     engine,
		cfg:        cfg,
		commentSvc: commentSvc,
	}
}

// Run starts the HTTP server and listens for OS shutdown signals
func (s *Server) Run() {
	srv := &http.Server{
		Addr:    ":" + s.cfg.Port,
		Handler: s.engine,
	}

	// 1. Start the server in a non-blocking Goroutine
	go func() {
		log.Printf("🚀 Engagement Service running on port %s", s.cfg.Port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("CRITICAL: Server failed to start: %v", err)
		}
	}()

	// 2. Wait for interrupt signal to gracefully shut down the server
	quit := make(chan os.Signal, 1)
	// kill (no param) default send syscall.SIGTERM
	// kill -2 is syscall.SIGINT (Ctrl+C)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("🛑 Shutting down server...")

	// 3. The context is used to inform the server it has 5 seconds to finish
	// whatever requests it is currently handling
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := srv.Shutdown(ctx); err != nil {
		log.Fatalf("Server forced to shutdown: %v", err)
	}

	if err := s.commentSvc.Shutdown(ctx); err != nil {
		log.Printf("CommentService shutdown with warning: %v", err)
	}

	log.Println("✅ Server exiting gracefully")
}
