# ==========================================
# Production Dockerfile for TMS SaaS Backend
# Node.js 20 on lightweight Alpine Linux
# ==========================================

# Stage 1: Dependencies & Build
FROM node:20-alpine AS dependencies
WORKDIR /app

# Install build dependencies for native node addons (if required)
RUN apk add --no-cache python3 make g++

COPY package*.json ./
RUN npm ci --only=production

# Stage 2: Production Runner
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5001

# Create non-root system user for security compliance
RUN addgroup -g 1001 -S tmsgroup && \
    adduser -u 1001 -S tmsuser -G tmsgroup

# Create persistent uploads directory with correct permissions
RUN mkdir -p /app/uploads && chown -R tmsuser:tmsgroup /app

# Copy production node_modules from dependencies stage
COPY --from=dependencies --chown=tmsuser:tmsgroup /app/node_modules ./node_modules
COPY --chown=tmsuser:tmsgroup package*.json ./
COPY --chown=tmsuser:tmsgroup src ./src

# Switch to unprivileged user
USER tmsuser

EXPOSE 5001

# Container Healthcheck probe
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:5001/api/v1/health || exit 1

CMD ["node", "src/server.js"]

