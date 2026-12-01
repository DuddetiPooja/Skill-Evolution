# Skill Evolution — Admin & Mentor Portal Backend

Node.js + Express + MongoDB backend powering the Admin Dashboard, Mentor Dashboard, and Student Dashboard of the Skill Evolution platform.

## 🔗 Live Demo

**[View the live app →](https://skskill-evolution-frontend.onrender.com)**

The live frontend is powered by this backend API.

> Hosted on Render (free tier). The first load may take 30–60 seconds if the app has been idle.

## Stack
- **Express** — REST API
- **MongoDB / Mongoose** — data store
- **JWT** — authentication, with role-based access (`admin`, `mentor`, `student`)
- **Multer** — video/note/assignment file uploads (served statically from `/uploads`)
- **bcryptjs** — password hashing
- **helmet, cors, express-rate-limit** — basic security hardening
- **Docker / Docker Compose** — containerized API + MongoDB setup

## 1. Setup

**Option A — Docker (recommended, no local MongoDB install needed):**
```bash
docker compose up --build
docker compose exec api npm run seed
```
API runs at `http://localhost:5000`, MongoDB runs alongside it automatically. See
`INTEGRATION_GUIDE.md` for details and environment overrides.

**Option B — native (you manage MongoDB yourself):**
```bash
cd skill-evolution-backend
npm install
cp .env.example .env      # then edit MONGO_URI / JWT_SECRET
npm run seed               # creates a sample admin, mentor, student, and course
npm run dev                # starts on http://localhost:5000
```

Seeded logins (from `npm run seed`):
| Role    | Email                        | Password       |
|---------|------------------------------|----------------|
| Admin   | admin@skillevolution.com     | (kept private) |
| Mentor  | mentor@skillevolution.com    | (kept private) |
| Student | student@skillevolution.com   | (kept private) |

## 2. Auth

```
POST /api/auth/register   { name, email, password }        -> creates a student
POST /api/auth/login      { email, password }               -> returns JWT
GET  /api/auth/me         (Bearer token)                    -> current user profile
```

Send the token on every protected request:
`Authorization: Bearer <token>`

## 3. Admin Dashboard endpoints (`/api/admin/*`, admin-only)

| Module         | Endpoints |
|----------------|-----------|
| Dashboard      | `GET /dashboard` — summary cards (students, mentors, courses, coins issued, pending reviews) |
| Students       | `GET/POST /students`, `GET/PUT/DELETE /students/:id` (student detail includes submissions, certificates, attendance %, coin history) |
| Mentors        | `GET/POST /mentors`, `PUT/DELETE /mentors/:id` |
| Courses        | `GET/POST /courses`, `PUT/DELETE /courses/:id` |
| Skill Coins    | `GET /skill-coins` (ledger + totals), `POST /skill-coins/adjust` (manual credit/debit) |
| Certificates   | `GET/POST /certificates`, `DELETE /certificates/:id` |
| Announcements  | `GET/POST /announcements`, `PUT/DELETE /announcements/:id` |
| Live Classes   | `GET/POST /live-classes`, `PUT/DELETE /live-classes/:id` |
| Leaderboard    | `GET /leaderboard?period=week\|month\|all` |
| Internship Tracker | `GET/POST /internships`, `PUT /internships/:id/stage`, `DELETE /internships/:id` |
| Rewards Catalog | `GET/POST /rewards`, `PUT/DELETE /rewards/:id` |
| Notifications  | `POST /notifications/broadcast` |
| Analytics/Charts | `GET /analytics/student-growth?range=30`<br>`GET /analytics/revenue`<br>`GET /analytics/course-progress`<br>`GET /analytics/assignment-completion`<br>`GET /analytics/active-students?range=30` |
| Reports        | `GET /reports/summary` |
| **Skill Assessment engine** | `GET/POST /skills`, `PUT/DELETE /skills/:id`<br>`GET/POST /questions`, `PUT/DELETE /questions/:id`<br>`GET/POST /career-paths`, `PUT/DELETE /career-paths/:id` |

## 4. Mentor Dashboard endpoints (`/api/mentor/*`, mentor-only)

| Module              | Endpoints |
|---------------------|-----------|
| Dashboard           | `GET /dashboard` |
| Upload Videos       | `POST /courses/:courseId/videos` (multipart field: `video`) |
| Upload Notes        | `POST /courses/:courseId/notes` (multipart field: `note`) |
| Lessons             | `GET /courses/:courseId/lessons`, `DELETE /lessons/:id` |
| Create Assignments  | `POST /assignments` (multipart field: `attachment` optional), `GET /assignments`, `PUT /assignments/:id` |
| Review Assignments  | `GET /assignments/:assignmentId/submissions`, `PUT /submissions/:id/review` (awards Skill Coins automatically on approval) |
| Attendance          | `POST /attendance`, `GET /attendance/:courseId` |
| Student Reports     | `GET /student-reports/:courseId` (per-student submission rate, avg marks, attendance %) |
| Quizzes             | `GET/POST /quizzes`, `PUT/DELETE /quizzes/:id`, `GET /quizzes/:id/attempts` (class performance) |

## 5. Student endpoints (`/api/student/*`, student-only)

| Module | Endpoints |
|---|---|
| Dashboard | `GET /dashboard` — stats cards (courses enrolled, lessons completed, assignments done, Skill Coins, streak), each with this-week/this-month deltas |
| My Courses | `GET /courses` — enrolled courses with computed progress %; `GET /progress` — overall donut-chart data |
| Lessons / Notes & Resources | `GET /courses/:courseId/lessons?type=video\|note`, `POST /lessons/:id/complete` (awards +40 coins, once per lesson) |
| Assignments | `GET /assignments` (with own submission status attached), `POST /assignments/:id/submit` (multipart field: `file`) |
| Quizzes | `GET /courses/:courseId/quizzes`, `POST /quizzes/:id/submit` (awards coins once, only on first attempt scoring ≥50%) |
| Attendance | `GET /attendance/:courseId` — own sessions + attendance % |
| Certificates | `GET /certificates` |
| Skill Coins | `GET /skill-coins` — balance + transaction history |
| Rewards | `GET /rewards` (catalog), `POST /rewards/:id/redeem`, `GET /redemptions` |
| Announcements | `GET /announcements` — filtered to this student's audience |
| Notifications | `GET /notifications`, `PUT /notifications/:id/read`, `PUT /notifications/read-all` |
| Calendar | `GET /calendar?from=&to=` — merges live classes, assignment due dates, and class sessions into one timeline |
| Internship Tracker | `GET /internship` |
| AI Mentor | `POST /ai-mentor/chat` `{message}`, `GET /ai-mentor/history`, `DELETE /ai-mentor/history` |
| Career Path / Skill Assessment | `GET /career-paths`, `GET /assessment/quiz`, `POST /assessment/submit`, `GET /assessment/latest`, `GET /assessment/history` |
| Leaderboard / Live Classes | `GET /leaderboard`, `GET /live-classes` (read-only) |

**Coin-earning triggers wired end-to-end:**
- Daily Login (+20) — awarded automatically in `POST /auth/login`, once per calendar day, with streak tracking
- Lesson Completed (+40) — `POST /student/lessons/:id/complete`
- Quiz Completed (+25 default, configurable per quiz) — `POST /student/quizzes/:id/submit`, first attempt only
- Assignment Submitted reward — awarded by mentor on `PUT /mentor/submissions/:id/review` with `status: "Approved"`
- Manual admin adjustment — `POST /admin/skill-coins/adjust`
- Redemption (spends coins) — `POST /student/rewards/:id/redeem`

Every award goes through `utils/awardCoins.js`, which updates the balance, logs a `Transaction`, and fires a `Notification` — so the ledger, the dashboard, and the notification feed can never fall out of sync with each other.

## 6. AI Mentor setup
The AI Mentor calls the Anthropic API directly. Set `ANTHROPIC_API_KEY` in `.env` (get one from
the Anthropic Console). `ANTHROPIC_MODEL` defaults to `claude-sonnet-5-5` and can be overridden.
If the key isn't set, the chat endpoint returns a clear 503 rather than crashing.

## 7. File uploads
Uploaded files are stored under `/uploads/videos`, `/uploads/notes`, `/uploads/assignments`,
`/uploads/submissions` and served statically at `http://localhost:5000/uploads/...`. Limits are
configurable via `MAX_VIDEO_SIZE_MB` / `MAX_NOTE_SIZE_MB` in `.env`. For production, swap the
disk storage in `middleware/upload.js` for S3 / Cloudinary / GCS.

## 8. Project structure
```
config/db.js                  MongoDB connection
models/                       User, Course, Lesson, Assignment, Submission,
                               Attendance, Transaction, Certificate, Announcement,
                               LiveClass, Skill, Question, CareerPath, AssessmentResult,
                               Notification, Quiz, QuizAttempt, Internship, RewardItem,
                               Redemption, ChatMessage
middleware/                   auth (JWT + role guard), upload (multer), errorHandler
controllers/                  authController, adminController, mentorController,
                               analyticsController, assessmentController,
                               studentController, aiMentorController
routes/                       authRoutes, adminRoutes, mentorRoutes, studentRoutes
utils/                        generateToken, awardCoins, notify, streak, grading, seed
tests/                        streak.test.js, grading.test.js (run via `npm test`)
server.js                     app entrypoint
```
