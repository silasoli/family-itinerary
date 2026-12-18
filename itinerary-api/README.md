# Family Itinerary API

Base API for the **Family Itinerary** app, built with [NestJS](https://nestjs.com/),
Postgres and TypeORM: passwordless (email OTP) authentication, trips, each
trip's appointments, day by day, the app's first screen, Today, a day of a
trip as a PDF, and a chat that answers questions about a trip.

## Features

- **Passwordless auth**: request a 6-digit code by email, exchange it for a JWT.
- **Allow list**: only addresses in `ALLOWED_EMAILS` may log in; the `User` row
  is created on the first successful login.
- **Postgres + TypeORM** with explicit migrations (no `synchronize`).
- Security middleware (helmet, hpp, CORS allow list), request throttling,
  env-var validation at boot, a health check, and an OpenAPI/Swagger UI
  outside production.

## Requirements

- Node.js **22+**
- Docker, for the local Postgres in the root's `docker-compose.yml` (production uses
  [Neon](https://neon.tech))
- SMTP credentials to send login codes

## Install

```bash
npm install
cp .env.example .env   # then fill in the values
```

See [`.env.example`](./.env.example) for every variable and what it does.

## Run locally

Start the database first. `docker-compose.yml` runs Postgres 16 on
`localhost:5432`, with development credentials that match `DATABASE_URL` in
`.env.example`. Its data lives in a named volume: `docker compose down` keeps
it, `docker compose down -v` wipes it.

```bash
docker compose up -d   # local Postgres, before the API
npm run migration:run  # creates the tables, once per fresh database
npm run start:dev      # watch mode
# or
npm run start          # one-off
```

To browse the database, start pgAdmin too, with the `tools` profile:

```bash
docker compose --profile tools up -d
```

pgAdmin opens at <http://localhost:5050> without a login, with the local
database already registered as "itinerary (local)". Its password, `itinerary`,
is asked on the first connection and can be saved. Both ports listen on
localhost only.

The API listens on `PORT` and serves a health check at `GET /health`. With
`API_DOCS_ENABLED=true`, the Swagger UI is served at `GET /docs`. It is never
served in Vercel's production environment, even with the flag on.

### Auth flow

1. `POST /session/otp` with `{ "email": "you@example.com" }` — always answers
   `204`, even for addresses not on the allow list (so it can't be used to probe
   who is allowed in). Allowed addresses receive a code by email.
2. `POST /session/login` with `{ "email": "...", "code": "123456" }` — returns
   `{ id, email, accessToken }`. The JWT is valid for `JWT_EXPIRES_IN`
   (default `30d`).

Protect routes with the JWT guard and read the user with the `@CurrentUser()`
decorator (`src/auth/guards`, `src/auth/decorators`).

### Trips

Every trip endpoint needs `Authorization: Bearer <accessToken>`, and any
family member can see and change any trip.

| Method   | Path         | Answer                                  |
| -------- | ------------ | --------------------------------------- |
| `POST`   | `/trips`     | `201` and the trip                      |
| `GET`    | `/trips`     | `200` and every trip, in the list order |
| `GET`    | `/trips/:id` | `200` and the trip, day by day          |
| `PATCH`  | `/trips/:id` | `200` and the trip after the edit       |
| `DELETE` | `/trips/:id` | `204`                                   |

A trip has a name, a destination, `startDate` and `endDate` (`YYYY-MM-DD`)
and `timeZone`, one of Brazil's 16 IANA zones, sent in any letter case. The
full contract is in
[`specs/001-trips/contracts/trips-api.md`](../specs/001-trips/contracts/trips-api.md).

Opening one trip also returns `days`: every date from `startDate` to
`endDate`, each with the appointments that cover it. Deleting a trip deletes
its appointments. Changing its time zone keeps every appointment's clock
time, and its dates can't leave an appointment outside
([`specs/002-appointments/contracts/trips-api-changes.md`](../specs/002-appointments/contracts/trips-api-changes.md)).

There is one trip at a time: two trips share at most the day one ends and the
next starts, and never start on the same day (`TRIP-005`). A new time zone is
refused when it would make an appointment overlap one of another trip
(`TRIP-006`)
([`specs/003-today/contracts/itinerary-api-changes.md`](../specs/003-today/contracts/itinerary-api-changes.md)).

### Appointments

Each trip has appointments, with the same session rule as trips: any family
member can add, correct and delete any of them.

| Method   | Path                              | Answer                                   |
| -------- | --------------------------------- | ---------------------------------------- |
| `POST`   | `/trips/:tripId/appointments`     | `201` and the appointment                |
| `PATCH`  | `/trips/:tripId/appointments/:id` | `200` and the appointment after the edit |
| `DELETE` | `/trips/:tripId/appointments/:id` | `204`                                    |

An appointment has a `type` (`transport`, `lodging`, `meal_or_tour` or
`free_time`), a title, a `start` and an `end`, and optionally a place, an
address, a booking code, notes and a link. Times are `YYYY-MM-DDTHH:MM`, the
clock at the destination, read in the trip's time zone: no offset, no
seconds. Appointments of different trips never overlap in time, each read in
its own trip's zone (`APPT-005`). The full contract is in
[`specs/002-appointments/contracts/appointments-api.md`](../specs/002-appointments/contracts/appointments-api.md).

### Today

The app's first screen, with the same session rule.

| Method | Path     | Answer                     |
| ------ | -------- | -------------------------- |
| `GET`  | `/today` | `200`, always, every field |

It brings the trip in progress at its destination, or else the next trip to
start, with today's date and the current time there, today's appointments and
the next one to start. `status` is `in_progress`, `upcoming` or `none`. The
optional `at` (`YYYY-MM-DD` or `YYYY-MM-DDTHH:MM`) previews another moment, as
the clock at every trip's destination. The full contract is in
[`specs/003-today/contracts/today-api.md`](../specs/003-today/contracts/today-api.md).

### Day PDF

One day of a trip as a PDF, with the same session rule.

| Method | Path                             | Answer                              |
| ------ | -------------------------------- | ----------------------------------- |
| `GET`  | `/trips/:id/pdf?date=YYYY-MM-DD` | `200` and the PDF, as an attachment |

The PDF is in Portuguese, on A4. It opens with the day, its place in the trip
and the trip, then, on a night spent in a lodging, a band that says where the
family sleeps. Below come the day's appointments in the trip view's order, each
with its times as the clock at the destination, its type and every detail it
has. A lodging that covers a night enters the list only as its check-in and
check-out. A character the font can't draw, such as an emoji, is left out. It
is made at each request and
never stored (`Cache-Control: no-store`), and named
`roteiro-<destination>-YYYY-MM-DD.pdf`. A day outside the trip is refused with
`PDF-001`. The full contract is in
[`specs/004-day-pdf/contracts/day-pdf-api.md`](../specs/004-day-pdf/contracts/day-pdf-api.md).

### Chat

One question about a trip, in Portuguese, answered by an AI, with the same
session rule.

| Method | Path              | Answer                                |
| ------ | ----------------- | ------------------------------------- |
| `POST` | `/trips/:id/chat` | `200` and `{ answer, directionsUrl }` |

The body is `{ "message": "o que temos amanhã?" }`, up to 500 characters. The
answer comes from the trip's appointments, the destination's weather forecast
([Open-Meteo](https://open-meteo.com)) and, for what they don't hold, such as
restaurants and opening hours, a web search that receives no trip data but the
destination. The AI decides what to look up, through read-only tools (a day,
an appointment, the next one, the forecast, the departures, a search, the way
there), in up to 5 rounds within 25 seconds. Asked which bus or transfer to
take, it lists the departures it finds, or the times written in the question,
and answers the one that fits the appointments around it, such as a check-out
and the next check-in, then the other options. The body may carry `history`,
up to the last 10 exchanges, so a follow-up question ("e depois do
check-out?") is understood.
`directionsUrl` opens Google Maps with the way to an appointment,
or is `null`. The chat only reads and stores nothing.

It needs `OPENAI_API_KEY`, a paid key of an OpenAI project with a hard monthly
limit of US$5; `OPENAI_MODEL` changes the model. Without the key, or with
OpenAI unavailable, it is refused with `CHAT-001` and everything else works. It
takes 10 requests a minute. The full contract is in
[`specs/005-ai-appointment-chat/contracts/chat-api.md`](../specs/005-ai-appointment-chat/contracts/chat-api.md).

### Errors

Every refusal has the same body, and the app relies on `error.id`. The text
of `error.message`, always a list, is in Portuguese and meant to be shown as
it is.

```json
{
  "timestamp": "2026-12-05T18:20:11.512Z",
  "path": "/trips",
  "error": { "id": "VAL-001", "message": ["Informe o nome da viagem."] }
}
```

The catalog is in
[`specs/001-trips/contracts/errors.md`](../specs/001-trips/contracts/errors.md),
the appointment refusals (`APPT-001` to `APPT-004`, `TRIP-003`, `TRIP-004`)
in
[`specs/002-appointments/contracts/errors.md`](../specs/002-appointments/contracts/errors.md),
`TRIP-005`, `TRIP-006` and `APPT-005` in
[`specs/003-today/contracts/errors.md`](../specs/003-today/contracts/errors.md),
`PDF-001` (a day outside the trip) in
[`specs/004-day-pdf/contracts/errors.md`](../specs/004-day-pdf/contracts/errors.md),
and `CHAT-001` (the AI is unavailable) in
[`specs/005-ai-appointment-chat/contracts/errors.md`](../specs/005-ai-appointment-chat/contracts/errors.md).

## Migrations

Migrations live in `src/database/migrations` and run against the database in
`DATABASE_URL`. The CLI uses `src/database/data-source.ts`.

```bash
# Generate a migration from the current entities vs. the live schema:
npm run migration generate CreateTrips

# Create an empty migration to write by hand:
npm run migration create SeedSomething

# Apply pending migrations:
npm run migration:run

# Roll back the last migration:
npm run migration:revert
```

`npm run migration` writes the file in `src/database/migrations` and takes only
a PascalCase name, passed to the TypeORM CLI without a shell.

> `migration generate` and `migration:run` need a reachable database: locally,
> run `docker compose up -d` first. The local Postgres has no TLS, so
> `.env.example` sets `DATABASE_SSL=false`. Neon requires TLS (keep
> `?sslmode=require` in the URL and leave `DATABASE_SSL` unset).

## Tests, lint and build

```bash
npm run test:unit       # unit tests (tests/unit, no DB or SMTP)
npm run test:int        # integration tests (tests/integration, needs the database)
npm run test:scripts    # tests of the scripts in scripts/
npm run lint:check      # eslint, no fixes
npm run format:check    # prettier, no writes
npm run build           # compile to dist/
```

Use `npm run lint` and `npm run format` to auto-fix.

## Deploy (Vercel)

The app ships as a serverless function. `npm run build` compiles to `dist/`,
and `api/index.js` loads `dist/serverless.js` (see `vercel.json`).

1. Import the repository in Vercel, with `itinerary-api` as the Root Directory.
2. Set the environment variables from `.env.example` in the Vercel dashboard,
   with Neon's pooled `DATABASE_URL` and without `DATABASE_SSL`.
3. Vercel's native Git integration deploys on push to `main`; `vercel.json`
   handles the build command and routing.

Run `npm run migration:run` against the production database whenever you ship a
schema change (migrations are not run automatically).

## Project structure

```
src/
  auth/        Email OTP + JWT (controller, services, entity, strategy, guard)
  users/       User entity + service (find-or-create on first login)
  trips/       Trip entity, CRUD service and controller, Brazil time zones
  appointments/ Appointment entity, service and controller, local times,
               days of a trip, no crossing between trips
  today/       GET /today: the trip of the moment and its day
  pdf/         GET /trips/:id/pdf: one day as a PDF (content, pdfkit renderer,
               printable text, DejaVu Sans fonts)
  chat/        POST /trips/:id/chat: questions about a trip (context, prompt,
               AI client, forecast, web search, directions link)
  mailer/      Nodemailer transporter + EJS login-code template
  health/      GET /health
  database/    TypeORM DataSource for the CLI + migrations
  common/      Env validation, throttler options, error catalog, exception
               filters, validation decorators, clock, itinerary write lock
  bootstrap.ts Shared app config (security, pipes, filters, Swagger)
  main.ts      Local server entry
  serverless.ts Vercel handler
```

## Third-party files

- `src/pdf/fonts/`: DejaVu Sans 2.37.3, regular and bold, embedded in the day
  PDF. Bitstream Vera license, with DejaVu's changes in the public domain:
  see [`src/pdf/fonts/LICENSE`](src/pdf/fonts/LICENSE).
