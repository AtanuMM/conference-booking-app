---
name: Conference booking app scaffolding
overview: "Build a monorepo conference-room booking app: Fastify + MongoDB backend with Google OAuth (restricted to @matrixmedia.com), strict MVC, a race-safe \"Slot Hold\" mechanism using a unique partial index plus TTL auto-release, and a React (Vite) + Tailwind frontend using TanStack Query with a timeline grid, booking modal, and dynamic slot extension."
todos:
  - id: backend-scaffold
    content: "Scaffold /backend Fastify project: package.json, server.js, config/env+db, error/validate/auth middleware, JSON response helpers, unified routes index"
    status: completed
  - id: backend-models
    content: Create Mongoose models User, Room, Booking with unique partial index on {room,slotStart} filtered to Held/Confirmed and TTL index on heldUntil
    status: completed
  - id: backend-auth
    content: Wire @fastify/oauth2 Google flow + @fastify/jwt + @fastify/cookie; enforce @matrixmedia.com domain; implement /auth/google, /auth/google/callback, /auth/me, /auth/logout
    status: completed
  - id: backend-rooms-slots
    content: Implement Room seeding + GET /rooms and GET /slots?roomId&date returning 12 slots 09:00-21:00 in VENUE_TZ with status and bookedBy
    status: completed
  - id: backend-bookings
    content: Implement POST /bookings/hold (single or extend via groupId), POST /bookings/confirm, DELETE /bookings/release using transactions; translate E11000 to 409 SLOT_UNAVAILABLE; validate with zod
    status: completed
  - id: backend-tests
    content: Author backend/test-requests.http covering rooms, slots, hold, extend, conflict (409), confirm, release, auth/me
    status: completed
  - id: frontend-scaffold
    content: Scaffold /frontend with Vite + React + Tailwind + TanStack Query + Lucide; set up AuthContext, API client with credentials, router
    status: completed
  - id: frontend-landing
    content: Build LandingPage with 'Sign in with MatrixMedia Gmail' button redirecting to /api/auth/google
    status: completed
  - id: frontend-dashboard
    content: "Build DashboardPage: RoomSidebar, date picker, TimelineGrid of 12 SlotCells with available/held/confirmed styling and BookedTooltip"
    status: completed
  - id: frontend-booking-modal
    content: "Build BookingModal: fires hold on open, shows 5-minute countdown, dynamic extension checkboxes for contiguous free slots, confirm/release actions, invalidates slot queries"
    status: completed
  - id: readme
    content: Write root README with setup steps (Mongo, Google OAuth credentials, env files, dev commands for both apps)
    status: completed
isProject: false
---

## 1. Repository Layout (Monorepo)

```
/backend
  package.json
  .env.example
  src/
    server.js                 # Fastify bootstrap
    config/
      env.js                  # dotenv + zod-validated config
      db.js                   # mongoose connect + index sync
    models/
      User.js
      Room.js
      Booking.js              # includes unique partial index + TTL index
    controllers/
      auth.controller.js
      room.controller.js
      slot.controller.js
      booking.controller.js
    services/
      slot.service.js         # builds 09:00-21:00 grid for a date/room
      booking.service.js      # hold/confirm/release with transactions
    routes/
      index.js
      auth.routes.js
      room.routes.js
      slot.routes.js
      booking.routes.js
    middleware/
      auth.middleware.js      # JWT verify + attach req.user
      validate.middleware.js  # zod validator factory
      error.middleware.js     # unified JSON error envelope
    schemas/                  # zod request schemas
    utils/
      slots.js                # slot math (venue TZ <-> UTC)
      response.js             # { success, data, error } helpers
  test-requests.http          # REST Client file covering all routes

/frontend
  package.json
  vite.config.js
  tailwind.config.js
  index.html
  src/
    main.jsx
    App.jsx
    api/client.js             # axios/fetch with credentials
    auth/AuthContext.jsx      # current user + logout
    hooks/
      useRooms.js             # TanStack Query
      useSlots.js
      useBookingMutations.js
    pages/
      LandingPage.jsx         # "Sign in with MatrixMedia Gmail"
      DashboardPage.jsx
    components/
      RoomSidebar.jsx
      TimelineGrid.jsx        # 12 slots 09:00-21:00
      SlotCell.jsx            # available / held / confirmed styles
      BookingModal.jsx        # hold on open, extension checkboxes, confirm/release
      BookedTooltip.jsx
      Spinner.jsx
    lib/format.js             # Intl.DateTimeFormat in browser TZ
```

## 2. Data Model (Mongoose)

### `User`
- `email` (String, unique, lowercase, required, must end in `@matrixmedia.com`)
- `displayName` (String, required)
- `avatar` (String)
- timestamps

### `Room`
- `name` (String, required, unique)
- `location` (String)
- `capacity` (Number, min 1)
- `active` (Boolean, default true)

### `Booking` — the core of concurrency safety
- `room` (ObjectId ref Room, required, indexed)
- `user` (ObjectId ref User, required)
- `slotStart` (Date, UTC, required) — one document per 1-hour slot (multi-slot bookings = multiple docs sharing a `groupId`)
- `slotEnd` (Date, UTC, required)
- `groupId` (ObjectId, required) — ties extended sessions together so they confirm/release atomically
- `status` (enum: `Held` | `Confirmed`, required)
- `heldUntil` (Date, nullable) — set only while `Held`

**Indexes (defined in the model file so `db.js` can `syncIndexes()`):**
- Unique partial index preventing any overlap:
  ```js
  BookingSchema.index(
    { room: 1, slotStart: 1 },
    { unique: true, partialFilterExpression: { status: { $in: ['Held', 'Confirmed'] } } }
  );
  ```
- TTL auto-expiry of abandoned holds:
  ```js
  BookingSchema.index({ heldUntil: 1 }, { expireAfterSeconds: 0 });
  ```
  Held docs set `heldUntil = now + 5 min`; Confirmed docs set it to `null` (TTL skips null values).

Why this works: the unique partial index makes the race impossible at the DB level — the second concurrent `insertOne` for the same `(room, slotStart)` throws `E11000`, which the controller translates to HTTP 409. The TTL index guarantees abandoned holds vanish automatically without a cron job.

## 3. Slot Model

- Venue window is 09:00-21:00 in a configurable `VENUE_TZ` (default `Asia/Kolkata`, set via env).
- Exactly 12 one-hour slots per room per day.
- `slot.service.js` `getGrid(roomId, date)`:
  1. Compute the 12 `slotStart` UTC timestamps for that local date.
  2. `Booking.find({ room, slotStart: { $in: starts }, status: { $in: ['Held','Confirmed'] } })`.
  3. Return `[{ slotStart, slotEnd, status, bookedBy? }]` — `bookedBy` populated only for `Confirmed`, so the UI can show "Booked by: X".

## 4. Concurrency-Safe Booking Flow

```mermaid
sequenceDiagram
    participant UI as Frontend
    participant API as Fastify
    participant DB as MongoDB
    UI->>API: POST /bookings/hold {roomId, slots:[t1]}
    API->>DB: insertMany Held docs (txn) with heldUntil=now+5m
    alt duplicate key
        DB-->>API: E11000
        API-->>UI: 409 SLOT_UNAVAILABLE
    else success
        DB-->>API: {groupId, holdIds}
        API-->>UI: 201 {groupId, slots, expiresAt}
    end
    UI->>API: POST /bookings/hold {roomId, slots:[t2], groupId} (extend)
    Note over API,DB: same unique-index protection
    UI->>API: POST /bookings/confirm {groupId}
    API->>DB: txn: updateMany status=Confirmed, heldUntil=null
    UI->>API: DELETE /bookings/release {groupId}  (cancel)
    API->>DB: deleteMany where status=Held AND groupId
```

- `groupId` ties a multi-slot session together; confirm/release operate on the whole group in a single transaction (`session.withTransaction`).
- Extension works by re-calling `/bookings/hold` with the same `groupId` and the new adjacent slot(s); the unique index still enforces availability.

## 5. API Endpoints (all JSON via `{ success, data, error }` envelope)

- `GET  /api/auth/google` → redirect to Google (`@fastify/oauth2`).
- `GET  /api/auth/google/callback` → validate email ends in `@matrixmedia.com`, upsert `User`, issue JWT in HttpOnly `sid` cookie, redirect to `/`.
- `GET  /api/auth/me` → current user.
- `POST /api/auth/logout` → clear cookie.
- `GET  /api/rooms` → list active rooms.
- `GET  /api/slots?roomId=...&date=YYYY-MM-DD` → 12-slot grid with statuses.
- `POST /api/bookings/hold` body `{ roomId, slots: [ISO], groupId? }` → creates Held docs.
- `POST /api/bookings/confirm` body `{ groupId }` → flips to Confirmed.
- `DELETE /api/bookings/release` body `{ groupId }` → deletes Held docs.
- All mutating routes require auth middleware; all bodies validated by zod via `validate.middleware.js`.

## 6. Auth (Google OAuth → @matrixmedia.com only)

- `@fastify/oauth2` for the Google flow, `@fastify/jwt` + `@fastify/cookie` for session.
- In the callback controller:
  ```js
  if (!profile.email.toLowerCase().endsWith('@matrixmedia.com')) {
    return reply.code(403).send(err('DOMAIN_NOT_ALLOWED'));
  }
  ```
- Upsert user, sign JWT (7d), set HttpOnly SameSite=Lax cookie.

## 7. Validation

- `zod` schemas per route in `/src/schemas`, applied via a small preHandler factory that returns 400 with a structured error list. Keeps controllers clean.

## 8. Frontend (React + Vite + Tailwind + TanStack Query)

- **Landing** (`LandingPage.jsx`): centered card, subtle gradient, single primary button "Sign in with MatrixMedia Gmail" → `window.location = /api/auth/google`.
- **Dashboard** (`DashboardPage.jsx`):
  - Left: `RoomSidebar` with search + active room highlight.
  - Right: date picker + `TimelineGrid` (12 `SlotCell`s stacked vertically, 09:00-21:00).
  - `SlotCell` styles (Tailwind):
    - Available: `bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-700`.
    - Held: `bg-amber-100 border-amber-300 text-amber-800 cursor-not-allowed`.
    - Confirmed: `bg-slate-200 border-slate-300 text-slate-500 cursor-not-allowed`.
    - Click behavior: available → open `BookingModal` (which fires hold); confirmed → `BookedTooltip` with "Booked by: X".
- **BookingModal**:
  - On open: `useMutation` hits `/bookings/hold` for the clicked slot, stores `groupId` + `expiresAt`.
  - Below the primary slot, render checkboxes for each contiguous later slot that is currently `Available` in the cached grid. Toggling a box fires `/bookings/hold` (extend) or `/bookings/release` for that one slot (by removing it from the group via a small `removeSlot` endpoint — or simpler, release the whole group and re-hold; we'll implement the former for UX).
  - Countdown showing remaining hold time (5:00 → 0:00).
  - "Confirm Booking" button → `/bookings/confirm`.
  - Closing modal without confirming → `/bookings/release`.
- **State**:
  - `AuthContext` for the current user (fetched once from `/auth/me`).
  - TanStack Query for `rooms`, `slots(roomId,date)`, with invalidation on every mutation so the grid reflects held/confirmed changes instantly.
- **Look & feel**: Inter font via Google Fonts, `rounded-2xl`, `shadow-sm`, subtle `transition-colors`, generous spacing, Lucide icons (`DoorOpen`, `Clock`, `Check`, `X`).

## 9. Testing Artifacts

- `backend/test-requests.http` (VS Code REST Client) covering:
  1. `GET /rooms`
  2. `GET /slots` for today
  3. `POST /bookings/hold` single slot
  4. `POST /bookings/hold` second slot same `groupId` (extension)
  5. `POST /bookings/hold` conflicting slot from another "user" → expect 409
  6. `POST /bookings/confirm`
  7. `DELETE /bookings/release` (on a held group)
  8. `GET /auth/me`

## 10. Config / Env (`backend/.env.example`)

```
PORT=4000
MONGO_URI=mongodb://localhost:27017/conf-booking
JWT_SECRET=change-me
COOKIE_SECRET=change-me
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:4000/api/auth/google/callback
ALLOWED_EMAIL_DOMAIN=matrixmedia.com
VENUE_TZ=Asia/Kolkata
FRONTEND_ORIGIN=http://localhost:5173
HOLD_TTL_SECONDS=300
```

Frontend reads `VITE_API_BASE_URL=http://localhost:4000/api`.

## 11. Key Technical Guarantees (recap)

- **Race condition**: solved by the unique partial index on `{ room, slotStart }` filtered to `status ∈ {Held, Confirmed}` — the database rejects the loser of any concurrent insert.
- **Abandoned holds**: MongoDB TTL index on `heldUntil` auto-deletes Held docs after 5 minutes — no background worker needed.
- **Multi-slot atomicity**: confirm/release use `session.withTransaction` keyed by `groupId`.
- **Extended sessions**: extension just adds another Held doc to the same `groupId`; availability is re-checked by the same unique index.
- **Domain restriction**: enforced server-side in the OAuth callback (client-side is cosmetic only).
- **JSON envelope**: every response is `{ success: boolean, data?: any, error?: { code, message, details? } }`.