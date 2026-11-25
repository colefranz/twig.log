# Calorie Tracker

Plain-text calorie and macro tracker powered by Google Gemini, NestJS, Next.js, and PostgreSQL.

## Prerequisites

- Node.js & npm
- Docker & Docker Compose
- Google Gemini API key

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start PostgreSQL:
   ```bash
   docker compose up -d
   ```

3. Configure environment variables:
   ```bash
   cp apps/api/.env.example apps/api/.env
   ```
   Set `GEMINI_API_KEY` in `apps/api/.env`.

4. Start the monorepo (`contracts`, `api` on `:3001`, `web` on `:3000`):
   ```bash
   npm run dev
   ```

5. Open `http://localhost:3000`.

> A default user and starter recipes are seeded automatically on API startup if the database is empty. To run the standalone seed script manually:
> ```bash
> npm run build -w api && npm run seed -w api
> ```
