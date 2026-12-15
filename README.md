# Community Notes

[![CI](https://github.com/Daifaizonaldridge/community-notes/actions/workflows/ci.yml/badge.svg)](https://github.com/Daifaizonaldridge/community-notes/actions/workflows/ci.yml)

Full-stack community notes application built to demonstrate end-to-end product
development: a React frontend, a REST API with structured error handling, and
Redis-backed rate limiting.

**Live:** https://mernapp-yr48.onrender.com/

**Stack:** React, Vite, Node.js, Express.js, MongoDB/Mongoose, Redis (Upstash)

![Community Notes architecture](docs/architecture.svg)

## Highlights

- REST API for note CRUD with consistent JSON error responses
  (`404` for missing notes, `500` for server errors, `429` when rate limited)
- Sliding-window rate limiting (100 requests/minute) backed by Upstash Redis
- Backend API tests with Vitest + supertest, run in GitHub Actions CI
  alongside frontend lint and build on every push and pull request
- Deployed end to end on Render

## Architecture

```text
React + Vite (Frontend/)
        │  HTTP / JSON
        ▼
Express API (Backend/src/app.js)
        ├── /api/notes routes → controllers → Mongoose Note model → MongoDB
        └── rate-limiter middleware → Upstash Redis
```

`Backend/src/server.js` is the production entry point: it connects to MongoDB
and starts listening. `Backend/src/app.js` builds the Express app with an
injected rate limiter, which lets the test suite exercise the API without a
database or Redis credentials.

## Local setup

Requires Node.js 20.

```bash
# 1. Backend
cd Backend
npm install
cp .env.example .env   # then fill in real values
npm run dev            # http://localhost:5001

# 2. Frontend (separate terminal)
cd Frontend
npm install
npm run dev            # http://localhost:5173
```

### Environment variables (`Backend/.env`)

| Variable | Purpose |
| --- | --- |
| `MONGO_URI` | MongoDB connection string |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token |
| `PORT` | API port (default `5001`) |
| `NODE_ENV` | `development` locally, `production` when deployed |

Never commit a real `.env` file; `Backend/.env.example` documents the shape.

## API examples

```bash
# List notes (newest first)
curl http://localhost:5001/api/notes

# Create a note
curl -X POST http://localhost:5001/api/notes \
  -H "Content-Type: application/json" \
  -d '{"title":"Hello","content":"First community note"}'
# → 201 { "_id": "...", "title": "Hello", "content": "First community note", ... }

# Update / delete
curl -X PUT http://localhost:5001/api/notes/<id> \
  -H "Content-Type: application/json" \
  -d '{"title":"Updated","content":"Edited content"}'
curl -X DELETE http://localhost:5001/api/notes/<id>
# → 200 { "message": "Note deleted successfully" }
```

Missing notes return `404 { "message": "Note not found" }`; exceeding the rate
limit returns `429 { "message": "Too many requests, please try again later." }`.

## Tests

```bash
cd Backend
npm test
```

The Vitest + supertest suite covers note CRUD success, `404`, and `500` paths
plus the rate-limiter middleware (`next()` within the limit, `429` over it,
error forwarding). The Note model and Upstash limiter are mocked, so tests
need no database, Redis, or network access.

## Project layout

```text
Backend/
  src/app.js            Express app factory (testable, injected rate limiter)
  src/server.js         Production entry point (DB connect + listen)
  src/routes/           /api/notes routes
  src/controllers/      Note CRUD handlers
  src/models/           Mongoose Note schema
  src/middleware/       Redis rate limiter
  tests/                Vitest + supertest suite
Frontend/
  src/pages/            Home, create, and note-detail pages
  src/components/       Navbar, note card, rate-limited UI
docs/
  architecture.svg      Architecture diagram
```
