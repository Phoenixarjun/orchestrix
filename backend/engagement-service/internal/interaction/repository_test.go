package interaction

import (
	"context"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/orchestrix/engagement-service/internal/domain"
	"github.com/stretchr/testify/assert"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func setupGorm(t *testing.T) (sqlmock.Sqlmock, *gorm.DB) {
	db, mock, err := sqlmock.New()
	assert.NoError(t, err)

	gormDB, err := gorm.Open(postgres.New(postgres.Config{
		Conn:                 db,
		DSN:                  "sqlmock",
		PreferSimpleProtocol: true,
		WithoutReturning:     true,
	}), &gorm.Config{})
	assert.NoError(t, err)

	return mock, gormDB
}

func TestInteractionRepository_SaveLike(t *testing.T) {
	mock, gormDB := setupGorm(t)
	repo := NewInteractionRepository(gormDB)

	like := &domain.Like{
		ProductID: "prod-123",
		UserID:    "user-456",
	}

	mock.ExpectBegin()
	mock.ExpectExec("INSERT INTO").
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	err := repo.SaveLike(context.Background(), like)

	assert.NoError(t, err)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestInteractionRepository_SaveLike_Error(t *testing.T) {
	mock, gormDB := setupGorm(t)
	repo := NewInteractionRepository(gormDB)

	like := &domain.Like{
		ProductID: "prod-123",
		UserID:    "user-456",
	}

	mock.ExpectBegin()
	mock.ExpectExec("INSERT INTO").
		WillReturnError(assert.AnError)
	mock.ExpectRollback()

	err := repo.SaveLike(context.Background(), like)

	assert.Error(t, err)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestInteractionRepository_RemoveLike(t *testing.T) {
	mock, gormDB := setupGorm(t)
	repo := NewInteractionRepository(gormDB)

	productID := "prod-123"
	userID := "user-456"

	mock.ExpectBegin()
	mock.ExpectExec("DELETE FROM").
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	err := repo.RemoveLike(context.Background(), productID, userID)

	assert.NoError(t, err)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestInteractionRepository_RemoveLike_Error(t *testing.T) {
	mock, gormDB := setupGorm(t)
	repo := NewInteractionRepository(gormDB)

	productID := "prod-123"
	userID := "user-456"

	mock.ExpectBegin()
	mock.ExpectExec("DELETE FROM").
		WillReturnError(assert.AnError)
	mock.ExpectRollback()

	err := repo.RemoveLike(context.Background(), productID, userID)

	assert.Error(t, err)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestInteractionRepository_SaveFavorite(t *testing.T) {
	mock, gormDB := setupGorm(t)
	repo := NewInteractionRepository(gormDB)

	favorite := &domain.Favorite{
		ProductID: "prod-123",
		UserID:    "user-456",
	}

	mock.ExpectBegin()
	mock.ExpectExec("INSERT INTO").
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	err := repo.SaveFavorite(context.Background(), favorite)

	assert.NoError(t, err)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestInteractionRepository_SaveFavorite_Error(t *testing.T) {
	mock, gormDB := setupGorm(t)
	repo := NewInteractionRepository(gormDB)

	favorite := &domain.Favorite{
		ProductID: "prod-123",
		UserID:    "user-456",
	}

	mock.ExpectBegin()
	mock.ExpectExec("INSERT INTO").
		WillReturnError(assert.AnError)
	mock.ExpectRollback()

	err := repo.SaveFavorite(context.Background(), favorite)

	assert.Error(t, err)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestInteractionRepository_RemoveFavorite(t *testing.T) {
	mock, gormDB := setupGorm(t)
	repo := NewInteractionRepository(gormDB)

	productID := "prod-123"
	userID := "user-456"

	mock.ExpectBegin()
	mock.ExpectExec("DELETE FROM").
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	err := repo.RemoveFavorite(context.Background(), productID, userID)

	assert.NoError(t, err)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestInteractionRepository_RemoveFavorite_Error(t *testing.T) {
	mock, gormDB := setupGorm(t)
	repo := NewInteractionRepository(gormDB)

	productID := "prod-123"
	userID := "user-456"

	mock.ExpectBegin()
	mock.ExpectExec("DELETE FROM").
		WillReturnError(assert.AnError)
	mock.ExpectRollback()

	err := repo.RemoveFavorite(context.Background(), productID, userID)

	assert.Error(t, err)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestInteractionRepository_HasUserLiked_True(t *testing.T) {
	mock, gormDB := setupGorm(t)
	repo := NewInteractionRepository(gormDB)

	productID := "prod-123"
	userID := "user-456"
	rows := sqlmock.NewRows([]string{"count"}).AddRow(1)

	mock.ExpectQuery("SELECT").
		WillReturnRows(rows)

	hasLiked, err := repo.HasUserLiked(context.Background(), productID, userID)

	assert.NoError(t, err)
	assert.True(t, hasLiked)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestInteractionRepository_HasUserLiked_False(t *testing.T) {
	mock, gormDB := setupGorm(t)
	repo := NewInteractionRepository(gormDB)

	productID := "prod-123"
	userID := "user-456"
	rows := sqlmock.NewRows([]string{"count"}).AddRow(0)

	mock.ExpectQuery("SELECT").
		WillReturnRows(rows)

	hasLiked, err := repo.HasUserLiked(context.Background(), productID, userID)

	assert.NoError(t, err)
	assert.False(t, hasLiked)
	assert.NoError(t, mock.ExpectationsWereMet())
}

func TestInteractionRepository_HasUserLiked_Error(t *testing.T) {
	mock, gormDB := setupGorm(t)
	repo := NewInteractionRepository(gormDB)

	productID := "prod-123"
	userID := "user-456"

	mock.ExpectQuery("SELECT").
		WillReturnError(assert.AnError)

	hasLiked, err := repo.HasUserLiked(context.Background(), productID, userID)

	assert.Error(t, err)
	assert.False(t, hasLiked)
	assert.NoError(t, mock.ExpectationsWereMet())
}
