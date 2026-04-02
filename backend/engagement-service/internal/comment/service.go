package comment

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/microcosm-cc/bluemonday"
	"github.com/orchestrix/engagement-service/internal/domain"
	"github.com/orchestrix/engagement-service/internal/infrastructure/broker"
)

// userServiceBaseURL is the internal address of the Java User Service.
// In production, this should come from a config/environment variable.
const userServiceBaseURL = "http://localhost:8083" // Corrected from 8081 to match application.yml server.port

// userServiceResponse mirrors the JSON shape of the Java UserProfileResponse DTO.
type userServiceResponse struct {
	AuthID          string `json:"authId"`
	FirstName       string `json:"firstName"`
	LastName        string `json:"lastName"`
	Email           string `json:"email"`
	ProfileImageURL string `json:"profileImageUrl"`
}

type commentService struct {
	repo       domain.CommentRepository
	publisher  broker.EventPublisher
	httpClient *http.Client
	wg         *sync.WaitGroup
}

// NewCommentService injects the repository, Kafka publisher, and an HTTP client for User Service calls.
func NewCommentService(repo domain.CommentRepository, publisher broker.EventPublisher) domain.CommentService {
	return &commentService{
		repo:      repo,
		publisher: publisher,
		// Reusable HTTP client with a tight timeout to avoid hanging goroutines.
		httpClient: &http.Client{Timeout: 5 * time.Second},
		wg:         &sync.WaitGroup{},
	}
}

// ─── User Service Orchestration ──────────────────────────────────────────────

// fetchUsersBatch makes a single GET call to the Java User Service batch endpoint
// and returns a map of authId -> UserProfile for O(1) lookup.
func (s *commentService) fetchUsersBatch(ctx context.Context, userIDs []string) map[string]*domain.UserProfile {
	result := make(map[string]*domain.UserProfile)
	if len(userIDs) == 0 {
		return result
	}

	ids := strings.Join(userIDs, ",")
	url := fmt.Sprintf("%s/api/users/batch?ids=%s", userServiceBaseURL, ids)

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		fmt.Printf("[ORCHESTRATION] Failed to create request: %v\n", err)
		return result // Return empty map; comments still render with fallback data.
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		fmt.Printf("[ORCHESTRATION] Failed to call User Service: %v\n", err)
		return result
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		fmt.Printf("[ORCHESTRATION] User Service returned non-200: %d\n", resp.StatusCode)
		return result
	}

	var users []userServiceResponse
	if err := json.NewDecoder(resp.Body).Decode(&users); err != nil {
		return result
	}

	for _, u := range users {
		profile := &domain.UserProfile{
			AuthID:          u.AuthID,
			Name:            strings.TrimSpace(u.FirstName + " " + u.LastName),
			Email:           u.Email,
			ProfileImageURL: u.ProfileImageURL,
		}
		result[u.AuthID] = profile
	}
	return result
}

// enrichComments fetches user data in parallel with comment retrieval and merges it in-memory.
func (s *commentService) enrichComments(ctx context.Context, comments []domain.Comment) []domain.Comment {
	if len(comments) == 0 {
		return comments
	}

	// Deduplicate UserIDs
	seen := make(map[string]struct{})
	var uniqueIDs []string
	for _, c := range comments {
		if _, ok := seen[c.UserID]; !ok {
			seen[c.UserID] = struct{}{}
			uniqueIDs = append(uniqueIDs, c.UserID)
		}
	}

	// Fetch user profiles once
	userMap := s.fetchUsersBatch(ctx, uniqueIDs)

	// Merge user data into each comment
	for i := range comments {
		if profile, ok := userMap[comments[i].UserID]; ok {
			comments[i].User = profile
		} else {
			// Graceful fallback: user data unreachable (User Service down), use a placeholder
			// We include a short fragment of the ID so the user can still distinguish between commenters
			idStr := comments[i].UserID
			shortID := "????"
			if len(idStr) > 4 {
				shortID = idStr[:4]
			} else if len(idStr) > 0 {
				shortID = idStr
			}
			
			comments[i].User = &domain.UserProfile{
				AuthID: comments[i].UserID,
				Name:   fmt.Sprintf("User-%s", strings.ToUpper(shortID)),
			}
		}
	}
	return comments
}

// ─── Service Methods ─────────────────────────────────────────────────────────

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
		_ = s.repo.IncrementReplyCount(ctx, *parentID)
	}

	// 5. Enrich with User Profile (Mutation/Query Symmetry fix).
	// We perform a best-effort call to the Java User Service. The comment is ALREADY
	// saved — this enrichment is purely cosmetic for the response payload. If it fails
	// (e.g. User Service is down), we log and return nil User; the frontend handles fallback.
	userMap := s.fetchUsersBatch(ctx, []string{userID})
	if profile, ok := userMap[userID]; ok {
		comment.User = profile
	} else {
		fmt.Printf("[ORCHESTRATION] AddComment: failed to enrich user profile for userID=%s, returning comment without User\n", userID)
	}

	// 6. Fire Asynchronous Event to Kafka
	s.wg.Add(1)
	go func(c *domain.Comment) {
		defer s.wg.Done()
		_ = s.publisher.PublishEvent(context.Background(), "CommentCreated", map[string]interface{}{
			"comment_id": c.ID,
			"product_id": c.ProductID,
			"user_id":    c.UserID,
			"is_reply":   c.ParentID != nil,
		})
	}(comment)

	return comment, nil
}



// GetProductComments fetches top-level comments and enriches them with user profiles.
// It uses a context-aware channel to prevent goroutine leaks if the request is cancelled.
func (s *commentService) GetProductComments(ctx context.Context, productID string, limit int, cursor *time.Time) ([]domain.Comment, error) {
	if limit <= 0 || limit > 50 {
		limit = 20
	}
	page := domain.CursorPagination{Limit: limit, Cursor: cursor}

	type dbResult struct {
		comments []domain.Comment
		err      error
	}

	// Run DB fetch in a goroutine; communicate result via a buffered channel.
	// Buffered (size 1) ensures the goroutine never leaks even if ctx is cancelled before we read.
	resultCh := make(chan dbResult, 1)
	go func() {
		comments, err := s.repo.GetTopLevelByProduct(ctx, productID, page)
		resultCh <- dbResult{comments: comments, err: err}
	}()

	// Wait for the DB result OR context cancellation — whichever comes first.
	select {
	case res := <-resultCh:
		if res.err != nil {
			return nil, res.err
		}
		return s.enrichComments(ctx, res.comments), nil
	case <-ctx.Done():
		return nil, fmt.Errorf("GetProductComments: request context cancelled: %w", ctx.Err())
	}
}

// GetThread fetches replies and enriches them with user profiles.
func (s *commentService) GetThread(ctx context.Context, parentID uuid.UUID, limit int, cursor *time.Time) ([]domain.Comment, error) {
	if limit <= 0 || limit > 100 {
		limit = 50
	}
	page := domain.CursorPagination{Limit: limit, Cursor: cursor}
	replies, err := s.repo.GetRepliesByParent(ctx, parentID, page)
	if err != nil {
		return nil, err
	}
	return s.enrichComments(ctx, replies), nil
}

// DeleteComment enforces the corrected RBAC rule:
// Admin can delete ANY comment. User can only delete THEIR OWN comment.
func (s *commentService) DeleteComment(ctx context.Context, commentID uuid.UUID, requesterID, requesterRole string) error {
	comment, err := s.repo.FindByID(ctx, commentID)
	if err != nil {
		return err
	}
	if comment == nil {
		return errors.New("comment not found")
	}

	// DEBUG LOGGING: Identify why deletion fails (ID mismatch or Role mismatch)
	fmt.Printf("[DEBUG] DELETE Check: CommentAuthorID=%s, RequesterID=%s, RequesterRole=%s\n", 
		comment.UserID, requesterID, requesterRole)

	isAdmin := strings.EqualFold(requesterRole, "ROLE_ADMIN") || strings.EqualFold(requesterRole, "ADMIN")
	isOwner := comment.UserID == requesterID

	// RBAC: Admin can delete any; user can only delete their own.
	if !isAdmin && !isOwner {
		return fmt.Errorf("forbidden: you do not have permission to delete this comment (RequesterID: %s, AuthorID: %s)", requesterID, comment.UserID)
	}

	obfuscatedContent := "[This comment has been deleted]"
	if isAdmin && !isOwner {
		obfuscatedContent = "[This comment has been removed by a moderator]"
	}

	err = s.repo.SoftDelete(ctx, commentID, obfuscatedContent)
	if err != nil {
		return err
	}

	s.wg.Add(1)
	go func(cid uuid.UUID, pid, uid string) {
		defer s.wg.Done()
		_ = s.publisher.PublishEvent(context.Background(), "CommentDeleted", map[string]interface{}{
			"comment_id": cid,
			"product_id": pid,
			"user_id":    uid,
		})
	}(commentID, comment.ProductID, requesterID)

	return nil
}

// UpvoteComment idempotently adds an upvote and increments the comment's score.
func (s *commentService) UpvoteComment(ctx context.Context, commentID uuid.UUID, userID string) error {
	comment, err := s.repo.FindByID(ctx, commentID)
	if err != nil {
		return err
	}
	if comment == nil {
		return errors.New("comment not found")
	}

	upvote := &domain.CommentUpvote{
		CommentID: commentID,
		UserID:    userID,
	}

	err = s.repo.SaveUpvote(ctx, upvote)
	if err != nil {
		// Composite PK violation = already upvoted. Treat as success (idempotent).
		if strings.Contains(err.Error(), "duplicate key") || strings.Contains(err.Error(), "UNIQUE constraint failed") {
			return nil
		}
		return err
	}

	if err := s.repo.IncrementUpvoteCount(ctx, commentID); err != nil {
		return err
	}

	s.wg.Add(1)
	go func(cid uuid.UUID, uid string) {
		defer s.wg.Done()
		_ = s.publisher.PublishEvent(context.Background(), "CommentUpvoted", map[string]interface{}{
			"comment_id": cid,
			"user_id":    uid,
		})
	}(commentID, userID)

	return nil
}

// ReportComment saves a moderation report for the given comment.
// Returns a 409-style error if this user has already reported this comment (spam prevention).
func (s *commentService) ReportComment(ctx context.Context, commentID uuid.UUID, userID, message string) error {
	message = strings.TrimSpace(message)
	if message == "" {
		return errors.New("report message cannot be empty")
	}

	// Verify the comment exists before saving a report against it.
	comment, err := s.repo.FindByID(ctx, commentID)
	if err != nil {
		return err
	}
	if comment == nil {
		return errors.New("comment not found")
	}

	// SPAM PREVENTION (Service Layer): Check if this user has already reported this comment.
	// This provides a clean error message. The DB unique index on (user_id, comment_id) is
	// the final safety net in case of concurrent requests.
	existingReport, err := s.repo.FindExistingReport(ctx, commentID, userID)
	if err != nil {
		return fmt.Errorf("failed to check existing report: %w", err)
	}
	if existingReport != nil {
		return errors.New("conflict: you have already reported this comment")
	}

	report := &domain.CommentReport{
		CommentID:     commentID,
		UserID:        userID,
		ReportMessage: message,
		IsReported:    true,
		Status:        "PENDING",
	}

	return s.repo.SaveReport(ctx, report)
}

// Shutdown gracefully waits for all pending background tasks (like Kafka event publishing) to complete,
// aborting if the context deadline is exceeded.
func (s *commentService) Shutdown(ctx context.Context) error {
	fmt.Println("[SHUTDOWN] CommentService: waiting for background publishers to finish...")
	done := make(chan struct{})

	go func() {
		s.wg.Wait()
		close(done)
	}()

	select {
	case <-done:
		fmt.Println("[SHUTDOWN] CommentService: all background publishers finished safely.")
		return nil
	case <-ctx.Done():
		fmt.Println("[SHUTDOWN] ⚠ WARNING ⚠ Forcing shutdown, some background tasks lost due to timeout.")
		return ctx.Err()
	}
}