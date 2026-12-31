# syntax=docker/dockerfile:1

FROM maven:3.9-eclipse-temurin-21-alpine AS builder
WORKDIR /workspace

COPY pom.xml ./
RUN mvn -B -ntp dependency:go-offline

COPY src ./src
RUN mvn -B -ntp -DskipTests package \
    && rm -f target/*.jar.original

FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app

# fontconfig + ttf-dejavu ensure headless PDFBox / ZXing rendering works on Alpine
RUN apk add --no-cache curl fontconfig ttf-dejavu \
    && addgroup -S appgroup \
    && adduser -S appuser -G appgroup \
    && mkdir -p /app/data/storage \
    && chown -R appuser:appgroup /app

COPY --from=builder --chown=appuser:appgroup /workspace/target/*.jar /app/app.jar

USER appuser

ENV SERVER_PORT=8080 \
    JAVA_TOOL_OPTIONS="-Xms256m -Xmx512m -XX:+UseG1GC -Djava.awt.headless=true -Duser.timezone=UTC"

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=5 \
    CMD curl -fsS http://127.0.0.1:8080/actuator/health/readiness || exit 1

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
