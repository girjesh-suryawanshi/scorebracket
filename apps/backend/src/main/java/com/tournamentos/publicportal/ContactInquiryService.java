package com.tournamentos.publicportal;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class ContactInquiryService {

    private static final int MAX_REQUESTS_PER_WINDOW = 5;
    private static final Duration RATE_WINDOW = Duration.ofMinutes(15);

    private final ContactInquiryRepository repository;
    private final StringRedisTemplate redisTemplate;
    private final Map<String, Deque<Instant>> fallbackWindows = new ConcurrentHashMap<>();

    ContactInquiryService(
            ContactInquiryRepository repository,
            StringRedisTemplate redisTemplate
    ) {
        this.repository = repository;
        this.redisTemplate = redisTemplate;
    }

    @Transactional
    public ContactResponseDto submit(ContactRequestDto request, String clientIp) {
        String key = (clientIp == null || clientIp.isBlank()) ? "unknown" : clientIp.trim();
        enforceRateLimit(key);

        ContactInquiryEntity entity = new ContactInquiryEntity(
                UUID.randomUUID(),
                request.fullName().trim(),
                request.email().trim().toLowerCase(),
                request.organizationName() != null ? request.organizationName().trim() : null,
                request.phone() != null ? request.phone().trim() : null,
                request.subject().trim(),
                request.message().trim(),
                key,
                Instant.now()
        );
        ContactInquiryEntity saved = repository.save(entity);
        return new ContactResponseDto(saved.getId(), saved.getCreatedAt(), "RECEIVED");
    }

    private void enforceRateLimit(String clientIp) {
        try {
            String redisKey = "rate:public:contact:" + clientIp;
            Long count = redisTemplate.opsForValue().increment(redisKey);
            if (count != null && count == 1L) {
                redisTemplate.expire(redisKey, RATE_WINDOW);
            }
            if (count != null && count > MAX_REQUESTS_PER_WINDOW) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many contact requests. Please try again later.");
            }
            return;
        } catch (ResponseStatusException rse) {
            throw rse;
        } catch (Exception ignored) {
            // Fallback to local sliding window when Redis is unavailable in dev
        }

        Instant cutoff = Instant.now().minus(RATE_WINDOW);
        Deque<Instant> timestamps = fallbackWindows.computeIfAbsent(clientIp, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst().isBefore(cutoff)) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= MAX_REQUESTS_PER_WINDOW) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many contact requests. Please try again later.");
            }
            timestamps.addLast(Instant.now());
        }
    }
}
