package comment

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/microcosm-cc/bluemonday"
	"github.com/orchestrix/engagement-service/internal/domain"
	"github.com/orchestrix/engagement-service/internal/infrastructure/broker"
)

type commentService struct {
	repo      domain.CommentRepository
	publisher broker.EventPublisher
}

// NewCommentService injects the repository and the Kafka publisher
func NewCommentService(repo domain.CommentRepository, publisher broker.EventPublisher) domain.CommentService {
	return &commentService{
		repo:      repo,
		publisher: publisher,
	}
}

func (s *commentService) AddComment(ctx context.Context, productID, userID, content string, parentID *uuid.UUID) (*domain.Comment, error) {
	// 1. Validation & Sanitization
	content = strings.TrimSpace(content)
	
	// FAANG XSS DEFENSE: Filter out malicious <script> and HTML tags.
	// UGCPolicy allows safe formatting (b, i, em, strong) but strips dangerous DOM elements.
	p := bluemonday.UGCPolicy()
	content = p.Sanitize(content)

	if content == "" {
		return nil, errors.New("comment content cannot be empty (or was entirely malicious HTML)")
	}

	comment := &domain.Comment{
		ProductID: productID,
		UserID:    userID,
		Content:   content,
		ParentID:  parentID,
	}

	// 2. Tree Root Calculation Logic (CRITICAL FOR PERFORMANCE)
	if parentID != nil {
		parent, err := s.repo.FindByID(ctx, *parentID)
		if err != nil {
			return nil, err
		}
		if parent == nil {
			return nil, errors.New("parent comment does not exist")
		}

		// If the parent already has a RootID, we inherit it.
		// If the parent has NO RootID, it means the parent IS the root.
		if parent.RootID != nil {
			comment.RootID = parent.RootID
		} else {
			comment.RootID = parentID
		}
	}

	// 3. Save to Database
	err := s.repo.Create(ctx, comment)
	if err != nil {
		return nil, err
	}

	// 4. Update Parent Counters (if it's a reply)
	if parentID != nil {
		_ = s.repo.IncrementReplyCount(ctx, *parentID) // Ignoring error here to not fail the user's request
	}

	// 5. Fire Asynchronous Event to Kafka (For Analytics/Notifications)
	// We run this in a goroutine so it doesn't block the HTTP response
	go func(c *domain.Comment) {
		_ = s.publisher.PublishEvent(context.Background(), "CommentCreated", map[string]interface{}{
			"comment_id": c.ID,
			"product_id": c.ProductID,
			"user_id":    c.UserID,
			"is_reply":   c.ParentID != nil,
		})
	}(comment)

	return comment, nil
}

func (s *commentService) GetProductComments(ctx context.Context, productID string, limit int, cursor *time.Time) ([]domain.Comment, error) {
	if limit <= 0 || limit > 50 {
		limit = 20 // Enforce a safe maximum limit
	}
	page := domain.CursorPagination{Limit: limit, Cursor: cursor}
	return s.repo.GetTopLevelByProduct(ctx, productID, page)
}

func (s *commentService) GetThread(ctx context.Context, parentID uuid.UUID, limit int, cursor *time.Time) ([]domain.Comment, error) {
	if limit <= 0 || limit > 100 {
		limit = 50
	}
	page := domain.CursorPagination{Limit: limit, Cursor: cursor}
	return s.repo.GetRepliesByParent(ctx, parentID, page)
}

// DeleteComment enforces Authorization and then performs a Soft Delete
func (s *commentService) DeleteComment(ctx context.Context, commentID uuid.UUID, userID string) error {
	comment, err := s.repo.FindByID(ctx, commentID)
	if err != nil {
		return err
	}
	if comment == nil {
		return errors.New("comment not found")
	}

	// Authorization Check: Only the author can delete their comment
	if comment.UserID != userID {
		return errors.New("unauthorized: you can only delete your own comments")
	}

	// We overwrite the content so it can't be recovered or displayed
	obfuscatedContent := "[This comment has been deleted by the user]"
	
	err = s.repo.SoftDelete(ctx, commentID, obfuscatedContent)
	if err != nil {
		return err
	}

	// Fire Async Kafka Event for downstream cleanup/analytics
	go func(cid uuid.UUID, pid, uid string) {
		_ = s.publisher.PublishEvent(context.Background(), "CommentDeleted", map[string]interface{}{
			"comment_id": cid,
			"product_id": pid,
			"user_id":    uid,
		})
	}(commentID, comment.ProductID, userID)

	return nil
}