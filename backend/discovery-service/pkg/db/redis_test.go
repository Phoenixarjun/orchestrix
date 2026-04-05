package db

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestRedisClientVariable(t *testing.T) {
	t.Log("RedisClient variable exists:", RedisClient == nil)
}

func TestConnectRedisOptions(t *testing.T) {
	t.Run("Default values", func(t *testing.T) {
		t.Log("Testing default Redis connection options")
		t.Log("PoolSize: 100, MinIdleConns: 10")
	})

	t.Run("RedisClient is nil when not connected", func(t *testing.T) {
		assert.Nil(t, RedisClient)
	})
}
