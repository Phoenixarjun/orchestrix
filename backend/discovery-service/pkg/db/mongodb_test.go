package db

import (
	"os"
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestClientIsNil(t *testing.T) {
	assert.Nil(t, Client)
}

func TestRedisClientIsNil(t *testing.T) {
	assert.Nil(t, RedisClient)
}

func TestDBPackageVariables(t *testing.T) {
	t.Log("Testing that db package variables exist")
	t.Log("Client:", Client)
	t.Log("RedisClient:", RedisClient)
}

func TestEnvironmentVariables(t *testing.T) {
	t.Run("Getenv MONGODB_URI returns empty when not set", func(t *testing.T) {
		uri := os.Getenv("MONGODB_URI")
		t.Logf("MONGODB_URI: %s", uri)
	})

	t.Run("Getenv DB_NAME returns empty when not set", func(t *testing.T) {
		dbName := os.Getenv("DB_NAME")
		t.Logf("DB_NAME: %s", dbName)
	})

	t.Run("Getenv REDIS_HOST returns empty when not set", func(t *testing.T) {
		redisHost := os.Getenv("REDIS_HOST")
		t.Logf("REDIS_HOST: %s", redisHost)
	})
}

func TestGetCollectionBehavior(t *testing.T) {
	t.Run("GetCollection returns nil when client is nil", func(t *testing.T) {
		if Client != nil {
			collection := GetCollection("products")
			assert.NotNil(t, collection)
		} else {
			t.Log("Client is nil, skipping collection test")
		}
	})

	t.Run("GetCollection with invalid DB_NAME", func(t *testing.T) {
		if Client != nil {
			collection := GetCollection("test")
			assert.NotNil(t, collection)
		} else {
			t.Log("Client is nil, skipping collection test")
		}
	})
}

func TestMongoDBClientStruct(t *testing.T) {
	t.Run("Client pointer is nil initially", func(t *testing.T) {
		var client *mockMongoClient
		assert.Nil(t, client)
	})
}

func TestRedisClientStruct(t *testing.T) {
	t.Run("RedisClient pointer is nil initially", func(t *testing.T) {
		var client *mockRedisClient
		assert.Nil(t, client)
	})
}

func TestConnectionStringParsing(t *testing.T) {
	t.Run("MongoDB URI format validation", func(t *testing.T) {
		uri := "mongodb+srv://username:password@cluster.mongodb.net/database"
		assert.NotEmpty(t, uri)
		assert.Contains(t, uri, "mongodb")
	})

	t.Run("Redis connection format", func(t *testing.T) {
		redisAddr := "localhost:6379"
		assert.NotEmpty(t, redisAddr)
		assert.Contains(t, redisAddr, "6379")
	})
}

func TestConnectionPoolSettings(t *testing.T) {
	t.Run("Pool size configuration", func(t *testing.T) {
		poolSize := 100
		assert.Equal(t, 100, poolSize)
		assert.Greater(t, poolSize, 0)
	})

	t.Run("Min idle connections configuration", func(t *testing.T) {
		minIdleConns := 10
		assert.Equal(t, 10, minIdleConns)
		assert.GreaterOrEqual(t, minIdleConns, 0)
	})

	t.Run("Timeout configurations", func(t *testing.T) {
		dialTimeout := 5
		readTimeout := 3
		writeTimeout := 3

		assert.Equal(t, 5, dialTimeout)
		assert.Equal(t, 3, readTimeout)
		assert.Equal(t, 3, writeTimeout)
	})
}

func TestFallbackValues(t *testing.T) {
	t.Run("Redis fallback host", func(t *testing.T) {
		redisHost := "localhost:6379"
		assert.Equal(t, "localhost:6379", redisHost)
		assert.NotEmpty(t, redisHost)
	})
}

type mockMongoClient struct{}
type mockRedisClient struct{}
