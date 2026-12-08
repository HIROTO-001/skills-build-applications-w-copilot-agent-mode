# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Keep React routing and page components separate from API access. Use the shared API client for relative `/api` requests, and render explicit loading, empty, and accessible error states for every capability.
- Logic tier decision: Implement one Express route for each capability in the `/api` contract. Validate request identifiers and required values before database operations, return deliberate 4xx responses for invalid or missing records, and keep MongoDB aggregation or recommendation logic out of the React components.
- Data tier decision: Define Mongoose models for users, teams, activities, and workouts with required fields and references. Use the seed script to populate representative, idempotent fixture data without removing unrelated records.
- Activity tracking approach: Validate `userId` and `teamId` as ObjectIds and as existing users and teams. Create a 201 response containing the submitted references, type, minutes, computed points, and timestamp; reject invalid input with 400 or another deliberate 4xx status.
- Team management approach: Require a team name and mascot, default the members array to an empty array, and accept member ObjectIds when creating or validating teams. Return 400 for a missing name.
- Leaderboard approach: Aggregate activity points by team, sort descending, and return 1-based ranks with `teamName`, `totalPoints`, and `rank`.
- Workout suggestions approach: Find the user by email, infer a focus from the user's fitness goal or recent activity pattern, select matching workouts, and include a reason tied to that pattern. Return a deliberate 4xx when the email is unknown.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend` — Run first. At baseline, 4 of 5 tests fail because the User, Team, Activity, and Workout schemas do not define all required contract fields; the seed test passes.
- API command: `npm run test:api --prefix octofit-tracker/backend` — Run after the data contracts pass. At baseline, all 4 tests fail: activity and team creation return 501 or lack validation, leaderboard entries are empty, and workout focus/reason selection is incorrect or incomplete.
- Frontend command: `npm test --prefix octofit-tracker/frontend` — Run after the API contract passes. At baseline, all 15 tests fail because the presentation components do not yet render API data or accessible loading, empty, and error states.
- Backend build command: `npm run build --prefix octofit-tracker/backend` — Run after backend changes. It passes at baseline and confirms that the backend TypeScript compiles.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend` — Run after frontend changes. It passes at baseline and confirms that TypeScript and the Vite production build succeed.
