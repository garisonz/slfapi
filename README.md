# slfapi
A service to other's pursuing truth, reflection, discipline, and completion. Ultimately, with aim in helping improve the world around me, by promoting others fulfill their destiny.

## Run locally

From the repository root:

```sh
docker compose up --build -d
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 to create an account and sign in. The API and interactive
Swagger docs run at http://localhost:8000/docs. Compose starts PostgreSQL 17,
waits for it to be healthy, applies Alembic migrations, and starts FastAPI.
PostgreSQL data persists in the `db-data` Docker volume.

## Frontend pages

The frontend uses [React Router](https://reactrouter.com/start/declarative/routing)
to give each screen its own URL:

| Page | URL | Page component | Access |
| --- | --- | --- | --- |
| Sign in | `/login` | `LoginPage.tsx` | Public |
| Create account | `/signup` | `SignupPage.tsx` | Public |
| Overview | `/dashboard` | `DashboardPage.tsx` | Signed in |
| Pursuits | `/pursuits` | `PursuitsPage.tsx` | Signed in |
| Habits & routines | `/routines` | `RoutinesPage.tsx` | Signed in |
| Pursuit repository | `/pursuits/:pursuitId/:tab?` | `RepositoryPage.tsx` | Owner only |
| Insights | `/insights` | `InsightsPage.tsx` | Signed in |
| Profile | `/account` | `AccountPage.tsx` | Signed in |
| Concept Guide | `/concept-guide` | `ConceptGuidePage.tsx` | Signed in |

Create new screens in `frontend/src/pages/` and add their routes in
`frontend/src/App.tsx`. Put private routes inside the existing `ProtectedRoute`
group. Add sidebar and breadcrumb links to `frontend/src/navigation.ts`.
Shared UI such as `Navbar`, `Button`, and `AuthForm` lives in
`frontend/src/components/`. Auth state lives in `frontend/src/auth/`, and account
API calls live in `frontend/src/api/auth.ts`.

Signed-out users visiting a private page are sent to `/login`, then returned to
that page after signing in. `/` opens Overview when signed in and the login
page otherwise. Unknown URLs show a page-not-found message. Sessions remain in
memory, so reloading a private page requires signing in again. Backend
authentication still enforces access to private data.

When hosting the built frontend, configure the web server to serve `index.html`
for client-side routes such as `/account`; Vite's development server handles
this automatically.

## Overview dashboard

**Today’s focus** is a private checklist with no item count limit. Add items,
check them off, or remove them. **Daily reflection** saves one editable response
per day. Use the date arrows to revisit earlier lists and reflections. Each day
starts fresh according to the browser’s local date.

**Quick commit** records an activity and its duration on an active pursuit’s
current branch. The contribution calendar counts commits from all pursuits
over 3, 6, or 12 months. The work lists show active pursuits in order of most
recent commit, unfinished milestones by due date (including overdue goals),
and open issues by severity. The date arrows only affect focus and reflection.

The authenticated API in `backend/routes/dashboard.py` serves the overview at
`GET /api/v1/dashboard` and each daily plan at `GET /api/v1/dashboard/YYYY-MM-DD`.
Migration `0004` adds the two daily tables. Run `docker compose up --build -d`
to update an existing local instance.

## Habits & routines

Open **Routines** in the sidebar or in any pursuit. Choose **New routine**,
then set a daily schedule or a flexible weekly target. Select recurring rest
days to keep those days free. A target of four means four distinct days, with
one check-in allowed per routine per local day. Weeks run Monday through Sunday.
The weekly target applies to the full week, even if you start partway through.

Check in on Overview or the Routines page. Once a flexible target is met, use
**Log extra** on another available day. Pause and resume without losing
check-ins. The weekly view also shows four previous weeks of history.

Automatic commits are optional. Set minutes and optional skill tags to log
each completion on the pursuit’s current branch. These commits appear in
Overview, Insights and the pursuit's history. Untimed check-ins count toward
weekly progress without adding time. Undoing today's timed check-in deletes
its linked commit, including edits. Deleting a linked commit also removes its
check-in. Deleting a routine removes the schedule and check-in history but
retains all commits.

Migration `0006` adds the routine tables. `GET /api/v1/routines` accepts an
IANA `timezone` and optional `pursuit_id`. The authenticated write routes are
under `/api/v1/pursuits/{pursuit_id}/routines` in `backend/routes/routines.py`.

## Insights

Use **Insights** to compare all pursuits or a single pursuit over the last 7 days,
28 days, 12 weeks, or 52 weeks. Each period includes today in your browser’s time
zone and compares against the preceding period of the same length. Weekly comparison
always covers the latest seven days against the seven before them. Select a pair
of bars for exact dates and values, or switch between minutes and commits.

- Time allocation counts each commit once. Skills receive the full duration of
  every commit they are tagged in, so skill totals can overlap.
- Momentum includes pursuits with no recent commits. Activity patterns use the
  time you logged the commit. Streaks count consecutive days within each window.
- Migration `0005` records milestone completion times. Reopening a milestone clears
  its timestamp. Older completions without a known date appear separately.
- Experiments compare original branch activity against direct commits to main
  over the selected period. A merge never double counts a commit.
- Search reflection history by text and type. Account-wide daily entries appear
  under **All pursuits** alongside repository reflections and replies.

The private `GET /api/v1/insights` endpoint accepts `days` (7, 28, 84 or 364),
`timezone` (IANA name, default UTC) and an optional `pursuit_id`.

## Pursuits

Open **Pursuits** and select **Create pursuit**. Enter a name, an optional
objective, a status, and optional skills separated by commas. Use the pencil
to edit or archive a pursuit. The trash button asks before permanently deleting it.

The API requires the same bearer token as the account endpoints. Each user
can only access their own pursuits. An unknown or unowned ID returns 404.

| Method | Route | Action |
| --- | --- | --- |
| GET | `/api/v1/pursuits` | List your pursuits, newest first |
| POST | `/api/v1/pursuits` | Create a pursuit |
| GET | `/api/v1/pursuits/{id}` | Read one pursuit |
| PUT | `/api/v1/pursuits/{id}` | Replace the editable fields |
| DELETE | `/api/v1/pursuits/{id}` | Permanently delete a pursuit |

POST and PUT accept the following JSON.

```json
{
  "name": "Piano",
  "objective": "Learn ten songs",
  "status": "active",
  "skills": ["Rhythm", "Sight reading"]
}
```

Only `name` is required. Missing fields default to an empty objective, an empty
skills list and `active` status, including on PUT. Other statuses are `paused`,
`completed` and `archived`.

## Pursuit repositories

Click a pursuit to open its README. Each tab has a direct URL. Your README
supports Markdown headings, lists, emphasis and links. Edit skills here or in
the pursuit form. Images and embedded HTML are disabled.

- **Commits** records completed work in minutes. Each commit keeps a stable
  seven-character ID when edited. Search by activity, notes, skills, milestone,
  branch or ID. The branch filter starts on all branches.
- **Issues** tracks severity and open or closed status. Link an issue to a
  milestone to include it in the goal's open issue count.
- **Milestones** accepts one checklist item per line. Check every task or use
  **Mark complete** for a goal without tasks. Promotion assigns the first free
  tag from v1.0, v2.0 and so on, then locks the completed milestone.
- **Branches** creates an experiment and selects it for new commits. Merging
  includes its commits in main while preserving their original branch.
  Archiving keeps them separate. Both actions close the experiment.
- **Releases** accepts a custom tag and achievement. Releases from all your
  pursuits appear on your private Profile timeline.
- **Reflections** supports notes, ideas, retrospectives and threaded replies.

Repository routes live in `backend/routes/repository.py`. The page loads its
data from `GET /api/v1/pursuits/{id}/repository` and Profile uses
`GET /api/v1/releases`. Deleting a pursuit also deletes all its repository data.

## Account API

| Method | Route | Request / behavior |
| --- | --- | --- |
| POST | `/api/v1/auth/signup` | JSON `email`, `password`; returns the new user (201) |
| POST | `/api/v1/auth/login` | JSON `email`, `password`; returns a bearer token and expiry |
| GET | `/api/v1/auth/me` | Returns only the authenticated user's account |
| POST | `/api/v1/auth/logout` | Revokes the current session (204) |

Signup requires a valid email and a password of 12–128 characters. Emails are
trimmed and lowercased; duplicates return 409. Invalid input returns 422. Missing,
invalid, expired, and revoked credentials return 401. Passwords are hashed with
Argon2 and never included in user responses. Random session tokens expire after
24 hours by default; only their SHA-256 digests are stored in PostgreSQL.

Example (use the same credentials for signup and login):

```sh
curl -X POST http://localhost:8000/api/v1/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","password":"a-long-example-password"}'

curl -X POST http://localhost:8000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@example.com","password":"a-long-example-password"}'

# Replace TOKEN with access_token from the login response.
curl http://localhost:8000/api/v1/auth/me -H 'Authorization: Bearer TOKEN'
curl -X POST http://localhost:8000/api/v1/auth/logout -H 'Authorization: Bearer TOKEN'
```

The React form keeps the token in memory: refreshing the page requires signing
in again. Logout revokes that login only; other devices remain signed in. In
Swagger, use **Authorize** to paste the token returned by `/login`.

## Backend development

To run FastAPI outside Docker (requires Python 3.12+ and `uv`):

```sh
docker compose up db -d
cd backend
uv sync --group dev
uv run alembic upgrade head
uv run uvicorn main:app --reload
```

Defaults use `postgresql+psycopg://slfapi:slfapi@localhost:5432/slfapi`.
See `.env.example` for settings. Compose reads the root `.env`; a local backend
reads `backend/.env`. `SESSION_HOURS` controls expiry and `CORS_ORIGINS` is a JSON
array of allowed frontend origins. Set `VITE_API_URL` in `frontend/.env` to change
the frontend's API base URL. The checked-in database credentials and HTTP setup
are for local development. Use a URL-safe database password in Compose; when
writing `DATABASE_URL` directly, URL-encode any special password characters.

Create a migration after changing SQLAlchemy models:

```sh
cd backend
uv run alembic revision --autogenerate -m "describe the schema change"
# Review the generated migration before applying it.
uv run alembic upgrade head
```

Tests use an isolated in-memory SQLite database by default:

```sh
cd backend
uv run pytest -q
# Optional: run API tests against a disposable, migrated PostgreSQL database.
TEST_DATABASE_URL=postgresql+psycopg://user:password@localhost/test_db uv run pytest -q
```

## Protecting future data

Start with the [backend guide](backend/README.md) for a file map, request flow,
and a complete example of private CRUD that you can adapt for your own data.

Use the `CurrentUser` dependency from `backend/auth.py` on private routes. For
user-owned records, add a non-null `user_id` foreign key and scope every read,
update, and delete to the authenticated user's ID. Never trust a caller-provided
user ID for authorization. For example, a route declared as
`def list_entries(user: CurrentUser, db: Db)` should query with
`select(Entry).where(Entry.user_id == user.id)`; set `user_id=user.id` on creation.
Import `Db` from `backend/database.py` and create feature routes in
`backend/routes/`. Account endpoints live in `backend/routes/auth.py`.
The public `/api/v1/hello` endpoint remains available.

This starter covers accounts and sessions. Email verification, password recovery,
login throttling, and production HTTPS configuration are separate follow-up work.
