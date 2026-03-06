package db

import (
	"context"
	"log"
	"os"
	"time"

	"go.mongodb.org/mongo-driver/bson" // Add this
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

var Client *mongo.Client

// ConnectDB initializes the MongoDB connection
func ConnectDB() {
	uri := os.Getenv("MONGODB_URI")
	if uri == "" {
		log.Fatal("MONGODB_URI environment variable is not set")
	}

	// We set a 10-second timeout so it doesn't hang forever if your IP isn't whitelisted
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	clientOptions := options.Client().ApplyURI(uri)

	// Connect to the cluster
	client, err := mongo.Connect(ctx, clientOptions)
	if err != nil {
		log.Fatalf("Failed to connect to MongoDB: %v", err)
	}

	// Ping the database to verify the connection is actually alive
	err = client.Ping(ctx, nil)
	if err != nil {
		log.Fatalf("Failed to ping MongoDB: %v", err)
	}

	log.Println("✅ Successfully connected to MongoDB Atlas!")
	Client = client

	// --- NEW: Create Database Indexes ---
	ensureIndexes()
}

// GetCollection is a helper to quickly grab a specific MongoDB collection
func GetCollection(collectionName string) *mongo.Collection {
	dbName := os.Getenv("DB_NAME")
	return Client.Database(dbName).Collection(collectionName)
}

// --- NEW FUNCTION ---
func ensureIndexes() {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	collection := GetCollection("products")

	// Define the index: We want "name" to be unique
	indexModel := mongo.IndexModel{
		Keys:    bson.D{{Key: "name", Value: 1}}, // 1 means ascending order
		Options: options.Index().SetUnique(true), // THIS IS THE MAGIC LINE
	}

	// Create the index in MongoDB
	_, err := collection.Indexes().CreateOne(ctx, indexModel)
	if err != nil {
		log.Printf("⚠️ Warning: Could not create unique index on products: %v\n", err)
	} else {
		log.Println("✅ Unique indexes ensured on products collection!")
	}
}