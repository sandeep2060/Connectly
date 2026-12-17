# Connectly — Social Discovery & Authentication Foundation

Connectly is an 18+ social discovery, friendship, and dating web application built with **React + Vite + Tailwind CSS** on the frontend and **Node.js + Express + Neon PostgreSQL** on the backend.

## Project Structure

- `src/` — React frontend (`/`, `/register`, `/login`, protected `/dashboard`)
- `server/` — Express API server, PostgreSQL schema/migrations, security middleware, and auth tests

## Setup Instructions

### 1. Create a Neon PostgreSQL Database (Free Tier)

1. Create a free project at [Neon](https://neon.tech).
2. Copy the PostgreSQL connection string (`postgresql://...sslmode=require`).

### 2. Configure Backend Environment

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env`:

```env
DATABASE_URL=postgresql://USER:PASSWORD@YOUR-NEON-HOST.neon.tech/connectly?sslmode=require
JWT_ACCESS_SECRET=replace-with-a-long-random-secret-at-least-32-chars
JWT_ACCESS_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
PORT=5000
REQUIRE_EMAIL_VERIFICATION=false
```

### 3. Run Database Migrations

```bash
cd server
npm run db:migrate
```

This applies `server/database/migrations/001_init_auth.sql` (creating `users`, `refresh_tokens`, indexes, constraints, and `updated_at` trigger).

### 4. Start Backend & Frontend Locally

Terminal 1 (Backend API):

```bash
cd server
npm run dev
```

Terminal 2 (Frontend Vite dev server with `/api` proxy):

```bash
npm install
npm run dev -- --host
```

## Running Automated Tests & Production Build

```bash
# Backend automated auth API test suite
cd server
npm test

# Frontend production build
cd ..
npm run build
```

## API Testing Instructions (curl / Postman)

Assume the API is running at `http://localhost:5000` (or via Vite proxy at `http://localhost:5173`).

### 1. Health Check
```bash
curl -i http://localhost:5000/api/health
```

### 2. Register an Account (18+ required)
```bash
curl -i -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Alex Rivera",
    "email": "alex@example.com",
    "password": "Connectly1!",
    "dateOfBirth": "1998-06-15"
  }'
```

### 3. Sign In (stores HttpOnly refresh cookie in `cookies.txt`)
```bash
curl -i -c cookies.txt -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alex@example.com",
    "password": "Connectly1!"
  }'
```

### 4. Access Protected Current User Endpoint
```bash
curl -i http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### 5. Rotate Refresh Token & Issue New Access Token
```bash
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:5000/api/auth/refresh
```

### 6. Sign Out & Revoke Refresh Token
```bash
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:5000/api/auth/logout
```
