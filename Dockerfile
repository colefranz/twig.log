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

# Pass API_URL at build time so Next.js rewrites bake in the Docker service name
ARG API_URL=http://api:3001
ENV API_URL=${API_URL}

# Build contracts -> api -> web
RUN npm run build

# --- Stage 2: API Runtime ---
FROM node:22-alpine AS api
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/contracts ./packages/contracts
COPY --from=builder /app/apps/api ./apps/api

EXPOSE 3001
CMD ["npm", "run", "start:prod", "-w", "api"]

# --- Stage 3: Web Runtime ---
FROM node:22-alpine AS web
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/contracts ./packages/contracts
COPY --from=builder /app/apps/web ./apps/web

EXPOSE 3000
CMD ["npm", "run", "start", "-w", "web"]