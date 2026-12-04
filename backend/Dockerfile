# syntax=docker/dockerfile:1
# Same image layout as the hospital backend. Build context: backend/ (see docker-compose.yml).

# =========================================================================
# Stage 1: Build application & extract Spring Boot layers
# =========================================================================
FROM eclipse-temurin:25-jdk-alpine AS builder

WORKDIR /build

# 1. Maven wrapper and build configuration (.mvn/maven.config loads .mvn/settings.xml: Nexus credentials, plain HTTP)
COPY mvnw pom.xml ./
COPY .mvn .mvn/

# Normalize line endings in case cloned on Windows with CRLF, and set executable bit
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw

# 2. Compile and package.
#    /root/.m2 is a BuildKit cache that outlives the build, so a release downloads only new artifacts.
#    The PMS workspace modules come from Nexus; its credentials are build secrets, never a layer.
COPY src ./src
RUN --mount=type=cache,target=/root/.m2,sharing=locked \
    --mount=type=secret,id=nexus_user,env=NEXUS_USER --mount=type=secret,id=nexus_password,env=NEXUS_PASSWORD \
    ./mvnw -B clean package -DskipTests

# 3. Extract the layered jar. The PMS workspace modules get their own layer (they change with most releases, the other
#    libraries rarely); a fixed timestamp makes a rebuilt layer byte for byte the same, so the registry already has it.
RUN java -Djarmode=tools -jar target/*.jar extract --destination /build/extracted \
    && mkdir /build/extracted/pms-lib \
    && mv /build/extracted/lib/pms-workspace-*.jar /build/extracted/pms-lib/ \
    && find /build/extracted -exec touch -t 198001010000 {} +

# =========================================================================
# Stage 2: Minimal, secure Alpine runtime
# =========================================================================
FROM eclipse-temurin:25-jre-alpine AS runtime

RUN addgroup -S appgroup && adduser -S appuser -G appgroup
# Uploads (filesystem store, a named volume in docker-compose.yml; a new volume takes this owner)
RUN mkdir -p /data/files && chown appuser:appgroup /data/files

WORKDIR /app

# Three layers, least changing first: third-party libraries, PMS workspace modules, the application jar.
COPY --from=builder --chown=appuser:appgroup /build/extracted/lib ./lib
COPY --from=builder --chown=appuser:appgroup /build/extracted/pms-lib ./lib
COPY --from=builder --chown=appuser:appgroup /build/extracted/*.jar ./app.jar

USER appuser

EXPOSE 8080

ENV STORAGE_ROOT=/data/files
ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -XX:+ExitOnOutOfMemoryError"

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
