package com.orchestrix.order_service.infrastructure.repository.redis;

import com.orchestrix.order_service.domain.repository.CartRepository;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.redis.core.HashOperations;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Repository;

import java.time.Duration;
import java.util.Map;

@Repository
public class RedisCartRepository implements CartRepository {

    private static final String CART_PREFIX = "cart:";
    private static final Duration GUEST_TTL = Duration.ofDays(7);
    private static final Duration USER_TTL = Duration.ofDays(30);

    private final RedisTemplate<String, Integer> redisTemplate;
    private final HashOperations<String, String, Integer> hashOperations;

    public RedisCartRepository(@Qualifier("cartRedisTemplate") RedisTemplate<String, Integer> cartRedisTemplate) {
        this.redisTemplate = cartRedisTemplate;
        this.hashOperations = cartRedisTemplate.opsForHash();
    }

    @Override
    public Map<String, Integer> getCart(String cartId) {
        return hashOperations.entries(resolveKey(cartId));
    }

    @Override
    public void addItemQuantity(String cartId, String productId, int quantity) {
        String key = resolveKey(cartId);
        hashOperations.increment(key, productId, quantity);
        refreshTtl(cartId, key);
    }

    @Override
    public void setItemQuantity(String cartId, String productId, int quantity) {
        String key = resolveKey(cartId);
        hashOperations.put(key, productId, quantity);
        refreshTtl(cartId, key);
    }

    @Override
    public void removeItem(String cartId, String productId) {
        hashOperations.delete(resolveKey(cartId), productId);
    }

    @Override
    public void deleteCart(String cartId) {
        redisTemplate.delete(resolveKey(cartId));
    }

    @Override
    public void mergeCarts(String sourceCartId, String targetCartId) {
        String sourceKey = resolveKey(sourceCartId);
        String targetKey = resolveKey(targetCartId);

        Map<String, Integer> sourceItems = hashOperations.entries(sourceKey);
        if (sourceItems.isEmpty()) {
            return;
        }

        sourceItems.forEach((productId, quantity) ->
                hashOperations.increment(targetKey, productId, quantity)
        );

        redisTemplate.delete(sourceKey);
        refreshTtl(targetCartId, targetKey);
    }

    private String resolveKey(String cartId) {
        return CART_PREFIX + cartId;
    }

    private void refreshTtl(String cartId, String key) {
        Duration ttl = cartId.startsWith("guest:") ? GUEST_TTL : USER_TTL;
        redisTemplate.expire(key, ttl);
    }
}