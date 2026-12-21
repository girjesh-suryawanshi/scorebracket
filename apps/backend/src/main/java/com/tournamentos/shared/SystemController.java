package com.tournamentos.shared;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.core.env.Environment;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.sql.DataSource;
import java.sql.Connection;
import java.time.Instant;
import java.util.Arrays;

/**
 * Phase 01 readiness endpoint verifying application, PostgreSQL, and Redis connectivity.
 */
@RestController
@RequestMapping("/api/v1/system")
@Tag(name = "System", description = "Foundation readiness and diagnostic endpoints")
public class SystemController {

    private final Environment environment;
    private final DataSource dataSource;
    private final RedisConnectionFactory redisConnectionFactory;

    public SystemController(
            Environment environment,
            DataSource dataSource,
            RedisConnectionFactory redisConnectionFactory
    ) {
        this.environment = environment;
        this.dataSource = dataSource;
        this.redisConnectionFactory = redisConnectionFactory;
    }

    @GetMapping("/info")
    @Operation(summary = "Get foundation system status")
    public SystemInfoResponse getSystemInfo() {
        return new SystemInfoResponse(
                "TournamentOS",
                "v1",
                Arrays.asList(environment.getActiveProfiles()),
                checkDatabase(),
                checkRedis(),
                Instant.now()
        );
    }

    private String checkDatabase() {
        try (Connection conn = dataSource.getConnection()) {
            return conn.isValid(2) ? "UP" : "DOWN";
        } catch (Exception ex) {
            return "DOWN";
        }
    }

    private String checkRedis() {
        try (var conn = redisConnectionFactory.getConnection()) {
            String pong = conn.ping();
            return "PONG".equalsIgnoreCase(pong) ? "UP" : "DOWN";
        } catch (Exception ex) {
            return "DOWN";
        }
    }
}
