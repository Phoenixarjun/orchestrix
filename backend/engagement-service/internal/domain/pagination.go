package domain

import "time"

// CursorPagination is shared across all domains to prevent OFFSET table scans.
type CursorPagination struct {
	Limit  int
	Cursor *time.Time // B-Tree indexed timestamp
}