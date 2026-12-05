# Implementation Plan: Trips

**Branch**: `feat/3-trips` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-trips/spec.md` (issue #3)

## Summary

Logged-in family members can register, list, open, edit and delete trips. A trip has a name, a destination, start and end calendar dates, and the IANA time zone of the destination.

The feature adds a `trips` module to the NestJS API:

- **Endpoints**: a guarded `/trips` resource, with POST, GET, GET `:id`, PATCH `:id` and DELETE `:id`.
- **Schema**: a `trips` table with `date` columns and a named check constraint ensuring the end is not before the start, created by the additive migration `CreateTrips`.
- **Time zones**: the 16 IANA zones of Brazil (trips happen in Brazil), looked up without regard to letter case.

The spec also makes every refusal in the API carry a catalog id and a Portuguese message, so the feature changes the shared setup too:

- the global `ValidationPipe` gets `transform: true` and an `exceptionFactory` that answers `VAL-001`;
- the JWT guard answers `AUTH-003`;
- the shared exception filter gives a catalog id to errors that have none (throttling, unknown routes, malformed JSON, unexpected errors).

Decisions and the alternatives rejected are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.7 on Node.js 22 (22.23.2 locally: ICU 78.2, tzdata 2026a)

**Primary Dependencies**:

- NestJS 11 (`@nestjs/common`, `@nestjs/core`, `@nestjs/passport` with `passport-jwt`, `@nestjs/swagger`, `@nestjs/throttler`);
- TypeORM 0.3, `class-validator` 0.14 and `class-transformer` 0.5.

No new dependency.

**Storage**:

- Postgres: 16 locally through `docker-compose.yml`, Neon in production.
- One new table, `trips`, created by the migration `CreateTrips`.

**Testing**:

- Jest with ts-jest, and supertest for the HTTP-level unit tests. All of it runs without a database (`npm run test:unit`, in CI).
- The migration and the constraint are checked by hand against the Docker Postgres ([quickstart.md](./quickstart.md)).

**Target Platform**: a Vercel serverless function (`src/serverless.ts`) in production, and the Nest server (`src/main.ts`) locally. Both go through `configureApp()`.

**Project Type**: a web service (REST API) whose only client is the family's Android app (an Expo APK).

**Performance Goals**: the list of up to 50 trips appears in under 2 seconds on a mobile connection (SC-006). Each request does one query plus an in-memory sort.

**Constraints**:

- zero cost and serverless, with no in-memory state between requests;
- every user-facing text in Brazilian Portuguese;
- schema decisions frozen once the migration reaches production. From 2026-12-13 no migration runs against it.

**Scale/Scope**: a handful of family members and tens of trips. It adds 5 endpoints, 1 table and about 20 source files, tests included.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Principle                               | Gate                                                                                                                                                                                                                                                         | Status |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| I. Family Only                          | Every trip endpoint requires a valid session (`AuthJwtGuard` on the controller). No owner, role or participant: every family member can read and change every trip.                                                                                          | Pass   |
| II. Minimal, Private Data               | Only name, destination, dates, time zone and timestamps. No upload, no document numbers, no authorship. Trips are kept until someone deletes them.                                                                                                           | Pass   |
| III. Deadline-Driven Scope              | Trips are a must-have, and the four stories are the delivery scope. No pagination, search or archiving. The only shared changes are the ones the spec requires (FR-017).                                                                                     | Pass   |
| IV. AI With Human Confirmation          | Not touched.                                                                                                                                                                                                                                                 | N/A    |
| V. Stable Contract for the Android App  | Every field is validated and unknown fields are refused. Every refusal comes from the catalog with a stable id and a Portuguese message, and every endpoint is documented in Swagger. The login endpoints' error bodies change, but no APK is installed yet. | Pass   |
| VI. Explicit Schema, Explicit Time      | Additive migration `CreateTrips`, generated and committed in the same PR. UUID primary key and `timestamptz` instants. Trip dates are `date` columns. The IANA zone is validated when it is set and returned with the dates.                                 | Pass   |
| VII. Serverless-Safe, Zero-Cost Runtime | The shared setup lives in `configureApp()` and in the shared filter. The time zone list is a constant inside the bundle: no file read, no network, no new environment variable.                                                                              | Pass   |
| VIII. Tested and Green Before Merge     | Unit tests without a database are written from the spec before the code. They cover the success path, every refusal, the boundaries (100 characters, the years 2000/2099, same-day trips, ties) and time zone normalization. CI stays green.                 | Pass   |

Development workflow: issue #3, branch `feat/3-trips`, Spec Kit flow. Before the PR, the `reviewer` subagent compares the diff with `spec.md` and CLAUDE.md.

No violation, so no Complexity Tracking entry. One CLAUDE.md rule changes in the same PR:

- **Errors**: the rule says catalog entries are prebuilt exceptions, but `VAL-001` is a catalog function, because its message list varies per request. The rule's wording is updated to allow it (research R7).

## Project Structure

### Documentation (this feature)

```text
specs/001-trips/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── trips-api.md     # the /trips endpoints
│   └── errors.md        # error body and refusal catalog, app-wide
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks), not created here
```

### Source Code (repository root)

```text
src/
├── trips/                                   # new module
│   ├── trips.module.ts
│   ├── constants/
│   │   ├── trips.errors.ts                  # TRIP_ERRORS: TRIP-001, TRIP-002
│   │   └── brazil-time-zones.ts             # the 16 IANA zones of Brazil (release 2025b)
│   ├── controllers/trips.controller.ts      # /trips, guarded, Swagger-documented
│   ├── dto/
│   │   ├── create-trip.dto.ts
│   │   ├── update-trip.dto.ts               # ValidateIf(value !== undefined) on every field
│   │   └── trip-response.dto.ts
│   ├── entities/trip.entity.ts              # @Check CHK_trips_end_not_before_start
│   ├── services/trips.service.ts            # CRUD, compareTrips, diff-only updates
│   └── time-zones.ts                        # toIanaTimeZone(): spelling from the list, or null
├── common/
│   ├── constants/
│   │   ├── common.errors.ts                 # new: COMMON_ERRORS (VAL-001, REQ-001..003)
│   │   └── server.errors.ts                 # + SRV-003, unexpected error
│   ├── exception-filters/
│   │   └── http-exception.filter.ts         # catalog id for id-less errors, by status
│   └── validation/                          # new
│       ├── validation-exception.factory.ts  # ValidationError[] -> VAL-001
│       └── validators.ts                    # IsCalendarDate, MaxCodePoints, IsSingleLine
├── auth/
│   ├── constants/auth.errors.ts             # MISSING_SUBJECT renamed INVALID_SESSION (AUTH-003)
│   ├── guards/auth-jwt.guard.ts             # handleRequest -> AUTH-003
│   └── strategies/auth-jwt.strategy.ts      # uses INVALID_SESSION
├── database/
│   ├── data-source.ts                       # + Trip in the entity list
│   └── migrations/<timestamp>-CreateTrips.ts
├── bootstrap.ts                             # ValidationPipe: transform + exceptionFactory
└── app.module.ts                            # + TripsModule

tests/unit/
├── trips/
│   ├── services/trips.service.unit.spec.ts
│   ├── controllers/trips.controller.unit.spec.ts   # supertest + configureApp + real JWT guard
│   └── time-zones.unit.spec.ts
├── common/
│   ├── validation/validators.unit.spec.ts
│   ├── validation/validation-exception.factory.unit.spec.ts
│   └── exception-filters/http-exception.filter.unit.spec.ts
└── auth/guards/auth-jwt.guard.unit.spec.ts
```

**Structure Decision**:

- The single NestJS project keeps its module-per-folder layout (`auth/`, `users/`, `health/`, `mailer/`), and Trips follows the `auth/` pattern: `constants/`, `controllers/`, `dto/`, `entities/`, `services/`.
- The shared validators go in `common/validation/`, because the global pipe uses them and appointments (#4) will reuse the date and text rules.
- README and CLAUDE.md are updated to describe the new module, the catalog prefixes (`VAL`, `REQ`, `TRIP`) and the time zone list update.

## Phase 0: Research

Done in [research.md](./research.md). No `NEEDS CLARIFICATION` was left. Main decisions:

- **R1. Time zones**: Brazil's 16 IANA zones, with no aliases, looked up in lower case. They are still needed because Brazil spans UTC−2 to UTC−5 and the server runs in UTC. A trip abroad means changing the list in code, with no migration.
- **R2. Dates**: Postgres `date` columns, hydrated by TypeORM as `YYYY-MM-DD`. A custom validator checks the format, that the date exists and the 2000–2099 window.
- **R3. "End not before start"**: a service check, the named constraint, and writes of the changed columns only. A violation of the constraint becomes `TRIP-002`.
- **R4. List order**: an in-memory comparator, with the pt-BR collator for names and the registration moment as the last tie-break.
- **R5. Text**: trimmed with `transform: true`, length counted in code points, line breaks refused.
- **R6. Partial edits**: `null` counts as missing, and an edit that changes nothing makes no `UPDATE`.
- **R7. Error catalog app-wide**: `VAL-001` from the pipe, `AUTH-003` from the guard, and catalog ids by status from the filter.
- **R8. Malformed ids**: the service answers `TRIP-001`; no `ParseUUIDPipe`.
- **R9. Tests**: service tests and HTTP tests, all without a database.
- **R10. Schema**: one additive migration. The cascade to appointments arrives with #4.

## Phase 1: Design

- [data-model.md](./data-model.md): the `Trip` entity, its columns and constraint, its validation rules and the edit rules.
- [contracts/trips-api.md](./contracts/trips-api.md): the five endpoints, with bodies and refusals.
- [contracts/errors.md](./contracts/errors.md): the error body and the refusal catalog, app-wide.
- [quickstart.md](./quickstart.md): how to check the feature locally, from migration to every story.

### Constitution Check, after design

The same gates still pass. The design adds nothing beyond what the spec asks for:

- no new dependency, environment variable or runtime state;
- the only schema change is the `trips` table;
- the shared changes are the ones FR-017 requires.

The login endpoints keep their behavior; only their error bodies gain ids and Portuguese messages. That stays within Principle V, because no APK is installed yet.

## Open Items

- **Validate the Docker Postgres against Neon**: requested in the plan review on 2026-12-05.
  - The schema was only exercised locally: `postgres:16` in Docker. Compare the version, the database collation and the `date`/`timestamptz` behavior with Neon before relying on it.
  - The list order does not depend on the database collation (research R4), but that has not been confirmed against Neon.
  - Done locally only, with no production check before the MVP is ready.

## Complexity Tracking

No violation to justify.
