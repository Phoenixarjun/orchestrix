package repository

import (
	"testing"

	"github.com/orchestrix/discovery-service/internal/models"
	"github.com/stretchr/testify/assert"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

func TestMongoProductRepository_CreateProduct(t *testing.T) {
	t.Run("failure - nil collection", func(t *testing.T) {
		repo := NewMongoProductRepository(nil)

		product := &models.Product{
			Name:  "iPhone 15",
			Brand: "Apple",
		}

		err := repo.CreateProduct(product)

		assert.Error(t, err)
		assert.Equal(t, "collection is nil", err.Error())
	})
}

func TestMongoProductRepository_GetAllProducts(t *testing.T) {
	t.Run("failure - nil collection", func(t *testing.T) {
		repo := NewMongoProductRepository(nil)

		products, err := repo.GetAllProducts()

		assert.Error(t, err)
		assert.Equal(t, "collection is nil", err.Error())
		assert.Nil(t, products)
	})
}

func TestMongoProductRepository_GetProducts(t *testing.T) {
	t.Run("failure - nil collection", func(t *testing.T) {
		repo := NewMongoProductRepository(nil)

		products, err := repo.GetProducts(bson.M{"category": "Electronics"}, 1, 10)

		assert.Error(t, err)
		assert.Equal(t, "collection is nil", err.Error())
		assert.Nil(t, products)
	})
}

func TestMongoProductRepository_CountProducts(t *testing.T) {
	t.Run("failure - nil collection", func(t *testing.T) {
		repo := NewMongoProductRepository(nil)

		count, err := repo.CountProducts(bson.M{})

		assert.Error(t, err)
		assert.Equal(t, "collection is nil", err.Error())
		assert.Equal(t, int64(0), count)
	})
}

func TestMongoProductRepository_GetProductByID(t *testing.T) {
	t.Run("failure - nil collection", func(t *testing.T) {
		repo := NewMongoProductRepository(nil)

		product, err := repo.GetProductByID(primitive.NewObjectID().Hex())

		assert.Error(t, err)
		assert.Equal(t, "collection is nil", err.Error())
		assert.Nil(t, product)
	})

	t.Run("failure - invalid hex id (nil coll)", func(t *testing.T) {
		repo := NewMongoProductRepository(nil)

		product, err := repo.GetProductByID("invalid-hex")

		assert.Error(t, err)
		assert.Equal(t, "collection is nil", err.Error())
		assert.Nil(t, product)
	})

	t.Run("failure - empty hex id (nil coll)", func(t *testing.T) {
		repo := NewMongoProductRepository(nil)

		product, err := repo.GetProductByID("")

		assert.Error(t, err)
		assert.Equal(t, "collection is nil", err.Error())
		assert.Nil(t, product)
	})
}

func TestMongoProductRepository_UpdateProduct(t *testing.T) {
	t.Run("failure - nil collection", func(t *testing.T) {
		repo := NewMongoProductRepository(nil)

		updatedData := &models.Product{
			Name:  "Updated Product",
			Price: 99.99,
		}

		err := repo.UpdateProduct(primitive.NewObjectID().Hex(), updatedData)

		assert.Error(t, err)
		assert.Equal(t, "collection is nil", err.Error())
	})

	t.Run("failure - invalid hex id (nil coll)", func(t *testing.T) {
		repo := NewMongoProductRepository(nil)

		updatedData := &models.Product{
			Name:  "Updated Product",
			Price: 99.99,
		}

		err := repo.UpdateProduct("invalid-hex", updatedData)

		assert.Error(t, err)
		assert.Equal(t, "collection is nil", err.Error())
	})
}

func TestMongoProductRepository_DeleteProduct(t *testing.T) {
	t.Run("failure - nil collection", func(t *testing.T) {
		repo := NewMongoProductRepository(nil)

		err := repo.DeleteProduct(primitive.NewObjectID().Hex())

		assert.Error(t, err)
		assert.Equal(t, "collection is nil", err.Error())
	})

	t.Run("failure - invalid hex id (nil coll)", func(t *testing.T) {
		repo := NewMongoProductRepository(nil)

		err := repo.DeleteProduct("invalid-hex")

		assert.Error(t, err)
		assert.Equal(t, "collection is nil", err.Error())
	})
}

func TestMongoProductRepository_NewMongoProductRepository(t *testing.T) {
	t.Run("with nil collection", func(t *testing.T) {
		repo := NewMongoProductRepository(nil)
		assert.NotNil(t, repo)
	})
}
