package com.tournamentos.shared;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Shared Redis-backed sliding-window rate limiter with in-memory fallback for public abuse protection.
 */
@Component
public class SimpleRateLimiter {

    private final StringRedisTemplate redisTemplate;
    private final Map<String, Deque<Instant>> memoryWindows = new ConcurrentHashMap<>();

    public SimpleRateLimiter(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    public void checkOrThrow(String key, int maxRequests, Duration window) {
        try {
            String redisKey = "rate:pub:" + key;
            Long count = redisTemplate.opsForValue().increment(redisKey);
            if (count != null && count == 1L) {
                redisTemplate.expire(redisKey, window);
            }
            if (count != null && count > maxRequests) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Rate limit exceeded. Please try again shortly.");
            }
            return;
        } catch (ResponseStatusException rse) {
            throw rse;
        } catch (Exception ignored) {
            // Fallback when Redis is not reachable locally
        }

        Instant cutoff = Instant.now().minus(window);
        Deque<Instant> bucket = memoryWindows.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (bucket) {
            while (!bucket.isEmpty() && bucket.peekFirst().isBefore(cutoff)) {
                bucket.pollFirst();
            }
            if (bucket.size() >= maxRequests) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Rate limit exceeded. Please try again shortly.");
            }
            bucket.addLast(Instant.now());
        }
    }
}
