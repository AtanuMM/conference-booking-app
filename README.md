# MatrixMedia Conference Room Booking

A high-performance conference room booking app with a race-safe "Slot Hold" mechanism.

- **Backend**: Node.js · Fastify · MongoDB (Mongoose) · zod validation · `@fastify/oauth2` (Google) + `@fastify/jwt` cookie sessions
- **Frontend**: React (Vite) · Tailwind CSS · TanStack Query · Lucide icons · React Router
- **Auth**: Google OAuth, restricted to `@matrixmedia.com` addresses
- **Concurrency**: Unique partial index on `(room, slotStart)` with status ∈ {Held, Confirmed} + TTL index on `heldUntil`

## Repository layout

```
/backend   Fastify API (MVC)
/frontend  Vite + React client
```

## Prerequisites

- Node.js 20+
- MongoDB 6+ (local `mongod` or Atlas)
  - **Transactions** require a replica set or Atlas. The backend automatically falls back to non-transactional writes on a standalone `mongod`; the unique index still guarantees race-safety.
- A Google Cloud OAuth 2.0 Client (Web application) with:
  - Authorized redirect URI: `http://localhost:4000/api/auth/google/callback`

## Setup

### 1. Backend

```bash
cd backend
cp .env.example .env
# Fill in MONGO_URI, JWT_SECRET, COOKIE_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
npm install
npm run dev
```

The server listens on `http://localhost:4000`. On first boot it:
1. Connects to MongoDB and calls `syncIndexes()` on all models (installs the unique partial + TTL indexes).
2. Seeds four default rooms if the `rooms` collection is empty.

### 2. Frontend

```bash
cd frontend
cp .env.example .env    # optional — defaults to http://localhost:4000/api
npm install
npm run dev
```

Open `http://localhost:5173`.

### 3. Sign in

Click **Sign in with MatrixMedia Gmail**. Only `@matrixmedia.com` Google accounts are accepted; any other domain is redirected back to the landing page with an error flag.

## Environment variables

### `backend/.env`

| Variable | Description |
| --- | --- |
| `PORT` | API port (default 4000) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | HS256 signing secret (≥16 chars) |
| `COOKIE_SECRET` | Cookie signing secret (≥16 chars) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | From Google Cloud Console |
| `GOOGLE_CALLBACK_URL` | Must match the redirect URI registered in Google |
| `ALLOWED_EMAIL_DOMAIN` | Defaults to `matrixmedia.com` |
| `VENUE_TZ` | IANA TZ for the 09:00-21:00 working window (default `Asia/Kolkata`) |
| `FRONTEND_ORIGIN` | CORS + redirect target (default `http://localhost:5173`) |
| `HOLD_TTL_SECONDS` | Hold lifetime (default 300 = 5 min) |

### `frontend/.env`

| Variable | Description |
| --- | --- |
| `VITE_API_BASE_URL` | Base URL of the backend (default `http://localhost:4000/api`) |

## API surface

All responses use the envelope `{ success, data?, error? }`. All mutating routes require the `sid` cookie.

| Method | Route | Description |
| --- | --- | --- |
| GET  | `/api/auth/google` | Start OAuth flow (redirect to Google) |
| GET  | `/api/auth/google/callback` | OAuth callback; enforces domain, issues cookie |
| GET  | `/api/auth/me` | Current user |
| POST | `/api/auth/logout` | Clear session cookie |
| GET  | `/api/rooms` | List active rooms |
| GET  | `/api/slots?roomId&date=YYYY-MM-DD` | 12-slot availability grid |
| POST | `/api/bookings/hold` | Hold one or more slots (supports `groupId` for extending) |
| POST | `/api/bookings/confirm` | Confirm a hold group atomically |
| DELETE | `/api/bookings/release` | Release a whole group or specific slots |

See `backend/test-requests.http` for a REST Client playbook that exercises every route including the 409 conflict path.

## Concurrency design

```
Booking
├── unique partial index: { room: 1, slotStart: 1 }  where status ∈ {Held, Confirmed}
└── TTL index: { heldUntil: 1 } expireAfterSeconds: 0
```

- Two users clicking the same slot in the same millisecond: MongoDB accepts exactly one `insertOne` — the loser receives `E11000`, which the service translates to HTTP `409 SLOT_UNAVAILABLE`.
- Abandoned holds are deleted automatically by the TTL monitor within ~60 s of `heldUntil`, without a background job.
- Extended sessions share a `groupId` so confirm/release act on the whole group in one transaction (or one filter when transactions aren't supported).

## Development scripts

### Backend
- `npm run dev` — start Fastify with `--watch`
- `npm start` — production start

### Frontend
- `npm run dev` — Vite dev server on 5173
- `npm run build` — production build to `dist/`
- `npm run preview` — preview the production build

## Production notes

- Run MongoDB as a replica set (or use Atlas) so multi-slot `insertMany`/`updateMany` operations are wrapped in real transactions.
- Set `NODE_ENV=production` to enable `Secure` cookies (requires HTTPS).
- Put the API and frontend behind the same domain (or configure `FRONTEND_ORIGIN` + CORS carefully) so the `sid` cookie is sent.
