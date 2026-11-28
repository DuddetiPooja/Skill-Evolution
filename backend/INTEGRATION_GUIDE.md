# Integration Guide — for whoever is connecting the frontend / learning system to this backend

This is a companion to `README.md` (which lists every endpoint). This file covers the
things you need to know *before* wiring anything up, with real request/response examples.

## 0. Fastest way to get a working database + API (recommended)

You don't need to install MongoDB yourself. If you have Docker installed:

```bash
docker compose up --build
```

This starts **both** MongoDB and the API together, wired to each other automatically.
- API: http://localhost:5000
- Mongo: localhost:27017 (persisted in a Docker volume, survives restarts)

Then seed test data (run once, while the containers are up):
```bash
docker compose exec api npm run seed
```

Confirm it's alive:
```bash
curl http://localhost:5000/api/health
```

Want to change JWT secret, CORS origins, or add the AI Mentor key? Create a `.env` file
next to `docker-compose.yml` (Compose reads it automatically) with `JWT_SECRET`,
`CLIENT_URL`, `ANTHROPIC_API_KEY` — see `.env.example` for the format.

To stop everything: `docker compose down` (add `-v` to also wipe the database).

**No Docker?** Fall back to a native install — see section 1 below.

## 1. Base URL & environment (native / no Docker)

```
http://localhost:5000/api          (local dev, after npm run dev)
```

Copy `.env.example` to `.env` and fill in:
- `MONGO_URI` — your MongoDB connection string
- `JWT_SECRET` — any long random string
- `CLIENT_URL` — **comma-separated list of every origin that will call this API.**
  If the frontend runs on `http://localhost:3000` and the learning system runs on
  `http://localhost:4000`, set:
  ```
  CLIENT_URL=http://localhost:3000,http://localhost:4000
  ```
  If you skip this, it defaults to `localhost:3000` and `localhost:5173` only — any other
  origin will get a CORS error on every request. This is the #1 thing that will look like
  "the backend is broken" when it's actually a missing origin in `.env`.

## 2. Auth flow

1. `POST /api/auth/login` with `{ email, password }` →
   ```json
   {
     "success": true,
     "data": {
       "_id": "665f...",
       "name": "Arjun Mehta",
       "email": "mentor@skillevolution.com",
       "role": "mentor",
       "avatar": "",
       "skillCoins": 0,
       "learningStreak": 0,
       "token": "eyJhbGciOi..."
     }
   }
   ```
2. Store `token`. Send it on **every** subsequent request:
   ```
   Authorization: Bearer eyJhbGciOi...
   ```
3. `role` tells the frontend which dashboard to route to (`admin`, `mentor`, or `student`).
   Admin routes (`/api/admin/*`) reject non-admins with `403`; mentor routes (`/api/mentor/*`)
   reject non-mentors the same way — the frontend doesn't need to duplicate that logic, just
   route on `role` and let the backend enforce it.

## 3. Response shape (every endpoint, no exceptions)

Success:
```json
{ "success": true, "data": { ... } }
```
or for list-summary endpoints, `data` may itself contain nested fields (e.g.
`data.byCourse`, `data.summary`) — see each endpoint in `README.md`.

Error (any 4xx/5xx):
```json
{ "success": false, "message": "Human-readable reason" }
```
Build one error handler on the frontend around `success === false` + `message` and it'll
cover every endpoint — the shape never changes.

## 4. File uploads (videos, notes, assignments)

Upload endpoints (e.g. `POST /api/mentor/courses/:courseId/videos`) expect
`multipart/form-data`, not JSON. Example field names:

| Endpoint | Field name |
|---|---|
| `POST /mentor/courses/:courseId/videos` | `video` |
| `POST /mentor/courses/:courseId/notes` | `note` |
| `POST /mentor/assignments` | `attachment` (optional) |
| `POST /student/assignments/:id/submit` | `file` |

Response includes a **relative** path, e.g. `"fileUrl": "/uploads/videos/video-17123-455.mp4"`.
The frontend must prepend the API base URL to render/download it:
```js
const fullUrl = `${API_BASE_URL}${fileUrl}`; // http://localhost:5000/uploads/videos/...
```

## 5. Charts / analytics (for the Admin dashboard graphs)

All five return `{ success: true, data: [...] }` with day-by-day or per-item arrays ready
to hand to a chart library (Recharts, Chart.js, etc.) with no extra transformation:

- `GET /api/admin/analytics/student-growth?range=30` → `[{date, newStudents, totalStudents}]`
- `GET /api/admin/analytics/revenue` → `{totalRevenue, totalEnrollments, byCourse, byCategory}`
- `GET /api/admin/analytics/course-progress` → `[{course, enrolledStudents, avgProgressPercent}]`
- `GET /api/admin/analytics/assignment-completion` → `[{assignment, course, completionRate}]`
- `GET /api/admin/analytics/active-students?range=30` → `{data: [...], summary: {dau, wau}}`

## 6. Quick smoke test before wiring the frontend

```bash
npm install
cp .env.example .env    # edit MONGO_URI, JWT_SECRET, CLIENT_URL
npm run seed             # creates admin/mentor/student test logins (see README)
npm run dev
curl http://localhost:5000/api/health
```
If `/api/health` returns `{"success":true, ...}`, the server and DB connection are good and
the rest is just calling the endpoints in `README.md`.

## 7. Known limitations to flag to the "learning system" side

- No websockets/SSE — notifications and live updates are polled (`GET /notifications`), not pushed.
- No payment gateway — `Course.price` exists but nothing charges a card.
- Revenue analytics is course-level, not per-transaction-over-time (no `Enrollment` model yet).
