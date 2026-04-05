package repository

import (
	"context"
	"errors"
	"time"

	"github.com/orchestrix/discovery-service/internal/models"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type MongoProductRepository struct {
	coll *mongo.Collection
}

func NewMongoProductRepository(coll *mongo.Collection) *MongoProductRepository {
	return &MongoProductRepository{
		coll: coll,
	}
}

func (r *MongoProductRepository) CreateProduct(product *models.Product) error {
	if r.coll == nil {
		return errors.New("collection is nil")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	product.ID = primitive.NewObjectID()
	product.CreatedAt = time.Now()
	product.UpdatedAt = time.Now()

	_, err := r.coll.InsertOne(ctx, product)
	return err
}

func (r *MongoProductRepository) GetAllProducts() ([]models.Product, error) {
	if r.coll == nil {
		return nil, errors.New("collection is nil")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	var products []models.Product

	cursor, err := r.coll.Find(ctx, bson.M{})
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	if err = cursor.All(ctx, &products); err != nil {
		return nil, err
	}

	if products == nil {
		return []models.Product{}, nil
	}

	return products, nil
}

func (r *MongoProductRepository) GetProducts(filter bson.M, page int64, limit int64) ([]models.Product, error) {
	if r.coll == nil {
		return nil, errors.New("collection is nil")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	var products []models.Product

	skip := (page - 1) * limit

	findOptions := options.Find()
	findOptions.SetSkip(skip)
	findOptions.SetLimit(limit)
	findOptions.SetSort(bson.D{{Key: "created_at", Value: -1}, {Key: "_id", Value: 1}})

	cursor, err := r.coll.Find(ctx, filter, findOptions)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	if err = cursor.All(ctx, &products); err != nil {
		return nil, err
	}

	if products == nil {
		return []models.Product{}, nil
	}

	return products, nil
}

func (r *MongoProductRepository) CountProducts(filter bson.M) (int64, error) {
	if r.coll == nil {
		return 0, errors.New("collection is nil")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	count, err := r.coll.CountDocuments(ctx, filter)
	if err != nil {
		return 0, err
	}

	return count, nil
}

func (r *MongoProductRepository) GetProductByID(id string) (*models.Product, error) {
	if r.coll == nil {
		return nil, errors.New("collection is nil")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return nil, err
	}

	var product models.Product
	err = r.coll.FindOne(ctx, bson.M{"_id": objID}).Decode(&product)
	if err != nil {
		return nil, err
	}

	return &product, nil
}

func (r *MongoProductRepository) UpdateProduct(id string, updatedData *models.Product) error {
	if r.coll == nil {
		return errors.New("collection is nil")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return err
	}

	updatedData.UpdatedAt = time.Now()

	update := bson.M{"$set": updatedData}

	_, err = r.coll.UpdateOne(ctx, bson.M{"_id": objID}, update)
	return err
}

func (r *MongoProductRepository) DeleteProduct(id string) error {
	if r.coll == nil {
		return errors.New("collection is nil")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return err
	}

	_, err = r.coll.DeleteOne(ctx, bson.M{"_id": objID})
	return err
}
