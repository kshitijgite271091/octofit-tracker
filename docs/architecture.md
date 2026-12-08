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

- Presentation tier decision: Keep React 19 routes in `octofit-tracker/frontend/src`, use the shared API client for relative `/api` requests, and render explicit loading, empty, error, and populated states without moving business logic into components.
- Logic tier decision: Keep Express routes in `octofit-tracker/backend/src/routes` and capability implementation in `octofit-tracker/backend/src/services`, using the existing error middleware to return deliberate 4xx responses for invalid input and missing records.
- Data tier decision: Keep Mongoose schemas in `octofit-tracker/backend/src/models` and seed data in `octofit-tracker/backend/src/scripts/seed.ts`; enforce required fields and references at the model boundary and preserve unrelated existing records during idempotent reseeding.
- Activity tracking approach: Validate submitted `userId` and `teamId` as ObjectIds, require existing referenced user and team records, reject malformed or missing input with 4xx responses, and store valid submissions with computed positive points and `occurredAt`.
- Team management approach: Require a team name and mascot and default `members` to an empty array; accept member ObjectId strings, retain submitted member references, and reject a missing name with `400`.
- Leaderboard approach: Aggregate each team's activities by summing `points`, sort descending by total, assign a 1-based rank, and return entries shaped as `teamName`, `totalPoints`, and `rank`.
- Workout suggestions approach: Find the matching seeded user by email, derive the first recommendation from that user's fitness goal or recent activity pattern, and return a matching workout with a reason; use a deliberate 4xx response for an unknown email.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Meaning: fails until Mongoose `User`, `Team`, `Activity`, and `Workout` requirements are implemented and the seed is idempotent while preserving sentinel records.
  - Baseline: 4 failures; seed and idempotency already pass, while required identity, team, activity, and workout fields fail.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Meaning: fails until Express services implement team and activity validation, leaderboard aggregation/ranking, and email-based workout selection.
  - Baseline: 4 failures; activity/team creation return placeholder `501`, leaderboard is empty, and workout suggestions do not match Mona or Hubot.
- Frontend command: `npm test --prefix octofit-tracker/frontend -- --run`
  - Meaning: fails until route components fetch and render all four capabilities, with loading, empty, and accessible API-failure states.
  - Baseline: 15 failures; routes render placeholder “Implementation pending” content instead of API data or required UI states.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Meaning: passes only after backend route, service, model, and seed TypeScript changes compile without errors.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Meaning: passes only after React, routing, API, and component TypeScript changes build successfully for Vite.
