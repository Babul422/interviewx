# Multi-stage Dockerfile for InterviewX Backend Service
# Stage 1: Build & compile TypeScript
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src/ ./src/

RUN npm run build

# Stage 2: Production runtime image
FROM node:22-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

# Install execution environments for candidate code runner (Python3, gcc, g++, openjdk)
RUN apk add --no-cache python3 g++ openjdk17-jre curl

COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

COPY --from=builder /app/dist ./dist

# Create non-root system user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
RUN mkdir -p uploads/resumes && chown -R appuser:appgroup /app
USER appuser

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:5000/api/v1/health/live || exit 1

CMD ["node", "dist/server.js"]

