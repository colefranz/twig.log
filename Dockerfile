# --- Stage 1: Build the monorepo ---
FROM node:22-alpine AS builder
WORKDIR /app

# Copy root and workspace package files first for better layer caching
COPY package.json package-lock.json ./
COPY packages/contracts/package.json ./packages/contracts/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/

# Install all dependencies
RUN npm ci

# Copy the rest of the source code
COPY . .

# Build contracts -> api -> web (web is a static export in production)
RUN npm run build:all

# --- Stage 2: Runtime (API + static web) ---
FROM node:22-alpine AS api
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/contracts ./packages/contracts
COPY --from=builder /app/apps/api ./apps/api
COPY --from=builder /app/apps/web/package.json ./apps/web/
COPY --from=builder /app/apps/web/out ./apps/web/out

ENV WEB_DIST=/app/apps/web/out
EXPOSE 3001
CMD ["npm", "run", "start:prod", "-w", "api"]
