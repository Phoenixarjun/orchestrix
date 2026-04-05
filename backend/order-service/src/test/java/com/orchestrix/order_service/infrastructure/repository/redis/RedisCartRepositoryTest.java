package com.orchestrix.order_service.infrastructure.repository.redis;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.HashOperations;
import org.springframework.data.redis.core.RedisTemplate;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@SuppressWarnings("unchecked")
class RedisCartRepositoryTest {

    @Mock
    private RedisTemplate<String, Integer> redisTemplate;

    @Mock
    private HashOperations<String, String, Integer> hashOperations;

    private RedisCartRepository repository;

    @BeforeEach
    void setUp() {
        when(redisTemplate.opsForHash()).thenReturn((HashOperations) hashOperations);
        repository = new RedisCartRepository(redisTemplate);
    }

    @Nested
    @DisplayName("getCart")
    class GetCart {

        @Test
        @DisplayName("should return cart items from Redis hash")
        void shouldReturnCartItems() {
            Map<String, Integer> expectedItems = new HashMap<>();
            expectedItems.put("prod-001", 2);
            expectedItems.put("prod-002", 1);

            when(hashOperations.entries("cart:user:123")).thenReturn(expectedItems);

            Map<String, Integer> result = repository.getCart("user:123");

            assertEquals(expectedItems, result);
            verify(hashOperations, times(1)).entries("cart:user:123");
        }

        @Test
        @DisplayName("should return empty map when cart does not exist")
        void shouldReturnEmptyMapWhenCartNotFound() {
            when(hashOperations.entries("cart:guest:abc")).thenReturn(new HashMap<>());

            Map<String, Integer> result = repository.getCart("guest:abc");

            assertTrue(result.isEmpty());
        }
    }

    @Nested
    @DisplayName("addItemQuantity")
    class AddItemQuantity {

        @Test
        @DisplayName("should increment item quantity in cart")
        void shouldIncrementQuantity() {
            when(redisTemplate.expire(anyString(), any(Duration.class))).thenReturn(true);

            repository.addItemQuantity("user:123", "prod-001", 3);

            verify(hashOperations, times(1)).increment("cart:user:123", "prod-001", 3);
            verify(redisTemplate, times(1)).expire("cart:user:123", Duration.ofDays(30));
        }

        @Test
        @DisplayName("should use guest TTL for guest cart")
        void shouldUseGuestTtlForGuestCart() {
            when(redisTemplate.expire(anyString(), any(Duration.class))).thenReturn(true);

            repository.addItemQuantity("guest:abc", "prod-001", 2);

            verify(redisTemplate, times(1)).expire("cart:guest:abc", Duration.ofDays(7));
        }
    }

    @Nested
    @DisplayName("setItemQuantity")
    class SetItemQuantity {

        @Test
        @DisplayName("should set item quantity in cart")
        void shouldSetQuantity() {
            when(redisTemplate.expire(anyString(), any(Duration.class))).thenReturn(true);

            repository.setItemQuantity("user:123", "prod-001", 5);

            verify(hashOperations, times(1)).put("cart:user:123", "prod-001", 5);
            verify(redisTemplate, times(1)).expire("cart:user:123", Duration.ofDays(30));
        }
    }

    @Nested
    @DisplayName("removeItem")
    class RemoveItem {

        @Test
        @DisplayName("should remove item from cart")
        void shouldRemoveItem() {
            doReturn(1L).when(hashOperations).delete("cart:user:123", "prod-001");

            repository.removeItem("user:123", "prod-001");

            verify(hashOperations, times(1)).delete("cart:user:123", "prod-001");
        }
    }

    @Nested
    @DisplayName("deleteCart")
    class DeleteCart {

        @Test
        @DisplayName("should delete entire cart from Redis")
        void shouldDeleteCart() {
            doReturn(true).when(redisTemplate).delete("cart:user:123");

            repository.deleteCart("user:123");

            verify(redisTemplate, times(1)).delete("cart:user:123");
        }
    }

    @Nested
    @DisplayName("mergeCarts")
    class MergeCarts {

        @Test
        @DisplayName("should merge source cart into target cart")
        void shouldMergeCarts() {
            Map<String, Integer> sourceItems = new HashMap<>();
            sourceItems.put("prod-001", 2);
            sourceItems.put("prod-002", 1);

            when(hashOperations.entries("cart:guest:abc")).thenReturn(sourceItems);
            doReturn(true).when(redisTemplate).delete("cart:guest:abc");
            when(redisTemplate.expire(anyString(), any(Duration.class))).thenReturn(true);

            repository.mergeCarts("guest:abc", "user:123");

            verify(hashOperations, times(1)).increment("cart:user:123", "prod-001", 2);
            verify(hashOperations, times(1)).increment("cart:user:123", "prod-002", 1);
            verify(redisTemplate, times(1)).delete("cart:guest:abc");
            verify(redisTemplate, times(1)).expire("cart:user:123", Duration.ofDays(30));
        }

        @Test
        @DisplayName("should do nothing when source cart is empty")
        void shouldDoNothingWhenSourceEmpty() {
            when(hashOperations.entries("cart:guest:abc")).thenReturn(new HashMap<>());

            repository.mergeCarts("guest:abc", "user:123");

            verify(hashOperations, never()).increment(anyString(), anyString(), anyInt());
            verify(redisTemplate, never()).delete(anyString());
        }
    }
}