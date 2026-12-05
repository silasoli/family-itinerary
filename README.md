# Family Itinerary API

Base API for the **Family Itinerary** app, built with [NestJS](https://nestjs.com/),
Postgres and TypeORM. This is the scaffold only — infrastructure plus
passwordless (email OTP) authentication — with **no business rules** yet.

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
- Docker, for the local Postgres in `docker-compose.yml` (production uses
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
npm run test:hooks      # Claude Code hook tests
npm run test:scripts    # tests of the scripts in scripts/
npm run lint:check      # eslint, no fixes
npm run format:check    # prettier, no writes
npm run build           # compile to dist/
```

Use `npm run lint` and `npm run format` to auto-fix.

## Deploy (Vercel)

The app ships as a serverless function. `npm run build` compiles to `dist/`,
and `api/index.js` loads `dist/serverless.js` (see `vercel.json`).

1. Import the repository in Vercel.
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
  mailer/      Nodemailer transporter + EJS login-code template
  health/      GET /health
  database/    TypeORM DataSource for the CLI + migrations
  common/      Env validation, throttler options, exception filters
  bootstrap.ts Shared app config (security, pipes, filters, Swagger)
  main.ts      Local server entry
  serverless.ts Vercel handler
```
