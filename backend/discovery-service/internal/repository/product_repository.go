package repository

import (
	"context"
	"time"

	"github.com/orchestrix/discovery-service/internal/models"
	"github.com/orchestrix/discovery-service/pkg/db"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

// Helper to get the MongoDB collection
func getCollection() *mongo.Collection {
	return db.GetCollection("products")
}

// 1. Create a Product
func CreateProduct(product *models.Product) error {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel() // This is Go's version of "finally". It ensures memory is cleaned up!

	product.ID = primitive.NewObjectID()
	product.CreatedAt = time.Now()
	product.UpdatedAt = time.Now()

	_, err := getCollection().InsertOne(ctx, product)
	return err // In Go, we return errors instead of throwing exceptions
}

// 2. Get All Products
func GetAllProducts() ([]models.Product, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	var products []models.Product

	// bson.M{} means "Match Everything" (no filters)
	cursor, err := getCollection().Find(ctx, bson.M{})
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx) // Always close the cursor!

	// Decode the MongoDB results into our Go slice (array)
	if err = cursor.All(ctx, &products); err != nil {
		return nil, err
	}

	// If DB is empty, return an empty array [] instead of null
	if products == nil {
		return []models.Product{}, nil
	}

	return products, nil
}


// 2. Get Products (With Filters AND Pagination)
func GetProducts(filter bson.M, page int64, limit int64) ([]models.Product, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	var products []models.Product

	// Calculate how many documents to skip
	skip := (page - 1) * limit

	// Set up MongoDB options for Pagination
	findOptions := options.Find()
	findOptions.SetSkip(skip)
	findOptions.SetLimit(limit)
	// Sort by newest first (-1 means descending), then _id for deterministic pagination
	findOptions.SetSort(bson.D{{Key: "created_at", Value: -1}, {Key: "_id", Value: 1}})

	// Pass the options into the Find query
	cursor, err := getCollection().Find(ctx, filter, findOptions)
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

// 2.5 Count Products (With Filters)
func CountProducts(filter bson.M) (int64, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	count, err := getCollection().CountDocuments(ctx, filter)
	if err != nil {
		return 0, err
	}

	return count, nil
}

// 3. Get a Single Product by ID
func GetProductByID(id string) (*models.Product, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	// Convert the string ID (e.g., "69ab0b...") to a MongoDB ObjectID
	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return nil, err
	}

	var product models.Product
	// FindOne returns exactly one document
	err = getCollection().FindOne(ctx, bson.M{"_id": objID}).Decode(&product)
	if err != nil {
		return nil, err // Returns an error if not found
	}

	return &product, nil
}

// 4. Update a Product (PUT)
func UpdateProduct(id string, updatedData *models.Product) error {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return err
	}

	// Always update the UpdatedAt timestamp!
	updatedData.UpdatedAt = time.Now()

	// Use $set so we don't accidentally overwrite the _id or CreatedAt fields
	update := bson.M{"$set": updatedData}

	_, err = getCollection().UpdateOne(ctx, bson.M{"_id": objID}, update)
	return err
}

// 5. Delete a Product (DELETE)
func DeleteProduct(id string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	objID, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return err
	}

	_, err = getCollection().DeleteOne(ctx, bson.M{"_id": objID})
	return err
}