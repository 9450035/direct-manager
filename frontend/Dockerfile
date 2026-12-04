# syntax=docker/dockerfile:1
# Same image layout as the hospital frontend. Build context: the repository root (see docker-compose.yml), because
# `npm run build` ends with pms-workspace-check, which reads ../backend/pom.xml and ../backend/src/main/java.

# =========================================================================
# Stage 1: Build production React/Vite SPA
# =========================================================================
FROM node:22-alpine AS builder

WORKDIR /app/frontend

# @apta/pms-ui-* come from Nexus; its credentials are build secrets, never a layer.
# shortcut: no package-lock.json yet, so `npm install`; commit a lock file and switch to `npm ci` for repeatable builds.
COPY frontend/package*.json frontend/.npmrc ./
RUN --mount=type=cache,target=/root/.npm,sharing=locked \
    --mount=type=secret,id=nexus_user,env=NEXUS_USER --mount=type=secret,id=nexus_password,env=NEXUS_PASSWORD \
    NEXUS_NPM_AUTH="$(printf '%s:%s' "$NEXUS_USER" "$NEXUS_PASSWORD" | base64 | tr -d '\n')" \
    npm install --prefer-offline --no-audit --no-fund

COPY backend/pom.xml /app/backend/pom.xml
COPY backend/src/main/java /app/backend/src/main/java
COPY frontend ./
RUN npm run build

# =========================================================================
# Stage 2: Nginx serving the SPA and proxying /api/ to the backend
# =========================================================================
FROM nginx:alpine AS runtime

RUN rm -rf /usr/share/nginx/html/*
COPY --from=builder /app/frontend/dist /usr/share/nginx/html
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://localhost:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
