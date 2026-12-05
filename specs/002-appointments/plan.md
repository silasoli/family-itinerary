# Implementation Plan: Appointments by Day

**Branch**: `feat/4-appointments` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-appointments/spec.md` (issue #4)

## Summary

Logged-in family members add, correct and delete a trip's appointments, each of one of four types, with a title, a start and an end, and optional place, address, booking code, notes and link. Opening a trip returns every day of it, each with the appointments that cover it, in time order, as the clock at the destination reads them.

The feature adds an `appointments` module to the NestJS API, and changes the trips module:

- **Endpoints**: a guarded `/trips/:tripId/appointments` resource, with POST, PATCH `:id` and DELETE `:id`. `GET /trips/:id` gains `days`. `PATCH /trips/:id` gains two refusals.
- **Times**: each start and end is the clock time at the destination, stored as a `date` and a `time(0)` and read in the trip's zone.
  - A change of the trip's zone keeps them as they are, per the clarification.
  - `Intl` finds the times that daylight saving skips (research R1, R2).
- **Schema**: an `appointments` table with a foreign key to `trips` (`ON DELETE CASCADE`), an index on it, and a named check that the end is after the start. It is created by the additive migration `CreateAppointments`.
- **Consistency**: appointment writes lock the trip's row `FOR SHARE`, and trip edits lock it `FOR UPDATE`. No appointment can end up outside its trip, even under concurrent requests (research R6).
- **Trip view**: days built in memory by pure functions, sorted with the pt-BR collator like the trip list (research R7).

Decisions and the alternatives rejected are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.7 on Node.js 22 (22.23.2 locally: ICU 78.2, tzdata 2026a)

**Primary Dependencies**:

- NestJS 11 (`@nestjs/common`, `@nestjs/core`, `@nestjs/passport` with `passport-jwt`, `@nestjs/swagger`, `@nestjs/typeorm`);
- TypeORM 0.3.31 with `pg` 8.23.1;
- `class-validator` 0.14.4 (validator 13.15.35) and `class-transformer` 0.5.

No new dependency: time zone rules come from `Intl`, which ships with Node.

**Storage**:

- Postgres: 16 locally through `docker-compose.yml`, Neon in production.
- One new table, `appointments`, created by the migration `CreateAppointments`. The `trips` table does not change.

**Testing**:

- Jest with ts-jest, and supertest for the HTTP-level unit tests. All of it runs without a database (`npm run test:unit`, in CI).
- The migration, the cascade, the check and the row lock are checked by hand against the Docker Postgres ([quickstart.md](./quickstart.md)).

**Target Platform**: a Vercel serverless function (`src/serverless.ts`) in production, and the Nest server (`src/main.ts`) locally. Both go through `configureApp()`.

**Project Type**: a web service (REST API) whose only client is the family's Android app (an Expo APK).

**Performance Goals**: a 30-day trip with 200 appointments opens in under 2 seconds on a mobile connection (SC-006). That is two indexed queries and an in-memory grouping, with an answer of about 90 KB (research R7).

**Constraints**:

- zero cost and serverless, with no in-memory state between requests;
- every user-facing text in Brazilian Portuguese;
- no zone other than the trip's may decide a day or an hour: not the server's, not the phone's, not Postgres's;
- schema decisions frozen once the migration reaches production. From 2026-12-13 no migration runs against it.

**Scale/Scope**:

- Data: a handful of family members, tens of trips, and up to a few hundred appointments per trip.
- Code: 3 new endpoints and 2 changed ones, 1 table, and about 25 source and test files.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Principle                               | Gate                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Status |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| I. Family Only                          | Every appointment endpoint requires a valid session (`AuthJwtGuard` on the controller). No owner, role or participant: every family member can read and change every appointment.                                                                                                                                                                                                                                                                                             | Pass   |
| II. Minimal, Private Data               | Appointment details are text: a title, times, a place, an address, a booking code, notes and a link, as Principle II lists. No upload or attachment, and no authorship. Appointments are kept until someone deletes them or their trip.                                                                                                                                                                                                                                       | Pass   |
| III. Deadline-Driven Scope              | Appointments by day are a must-have. There is no endpoint beyond the spec: no single read, no listing, no search, no recurrence. Nothing is hard-coded to the December 2026 trip.                                                                                                                                                                                                                                                                                             | Pass   |
| IV. AI With Human Confirmation          | Not touched.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | N/A    |
| V. Stable Contract for the Android App  | Every field is validated and unknown fields are refused. Every refusal comes from the catalog with a stable id and a Portuguese message, and every endpoint is documented in Swagger. The trip endpoints change only by addition: `days` on `GET /trips/:id`, two new refusals on `PATCH`. Concurrent edits stay "last write wins" per column.                                                                                                                                | Pass   |
| VI. Explicit Schema, Explicit Time      | Additive migration `CreateAppointments`, generated and committed in the same PR. UUID primary key and `timestamptz` instants (`createdAt`, `updatedAt`). Appointment times are the clock at the destination, per the clarification, stored as `date` and `time` like the trips' calendar dates, and read in the trip's zone. Days, order and the daylight saving checks use the trip's zone only, and every answer returns it with the times. See research R1 and Open Items. | Pass   |
| VII. Serverless-Safe, Zero-Cost Runtime | Work finishes within the request: one transaction per write, with a row lock held only for its length. No new environment variable, file, dependency or background work. The module is wired through `AppModule`, so it applies to both entry points.                                                                                                                                                                                                                         | Pass   |
| VIII. Tested and Green Before Merge     | Unit tests without a database are written from the spec before the code. They cover the success path, every refusal and the boundaries: 00:00 at both ends of the trip, an end at `T00:00`, days across time zones, a skipped and a repeated daylight saving time, text limits and ties. CI stays green.                                                                                                                                                                      | Pass   |

Development workflow: issue #4, branch `feat/4-appointments`, Spec Kit flow. Before the PR, the `reviewer` subagent compares the diff with `spec.md` and CLAUDE.md.

No violation, so no Complexity Tracking entry. Two notes for the PR:

- **The trips feature's code changes**:
  - `TripsService.update` runs in a transaction and gains `TRIP-003` and `TRIP-004`;
  - `GET /trips/:id` returns `days`.
  - Their tests change with them.
- **CLAUDE.md** gains two lines:
  - a pitfall: appointment times are `date` plus `time`, never `timestamp`, which `pg` and TypeORM turn into a `Date` in the process's zone;
  - a decision: an appointment's time is the destination's clock, read in the trip's current zone.

## Project Structure

### Documentation (this feature)

```text
specs/002-appointments/
├── spec.md
├── plan.md                    # this file
├── research.md                # Phase 0
├── data-model.md              # Phase 1
├── quickstart.md              # Phase 1
├── contracts/
│   ├── appointments-api.md    # the /trips/:tripId/appointments endpoints
│   ├── trips-api-changes.md   # GET /trips/:id with days, PATCH refusals, cascade
│   └── errors.md              # TRIP-003, TRIP-004, APPT-001..004
├── checklists/
│   └── requirements.md
└── tasks.md                   # Phase 2 (/speckit-tasks), not created here
```

### Source Code (repository root)

```text
src/
├── appointments/                                  # new module
│   ├── appointments.module.ts                     # forFeature([Appointment, Trip]), exports AppointmentsService
│   ├── constants/
│   │   ├── appointments.errors.ts                 # APPOINTMENT_ERRORS: APPT-001..004
│   │   └── appointment-types.ts                   # transport, lodging, meal_or_tour, free_time
│   ├── controllers/appointments.controller.ts     # /trips/:tripId/appointments, guarded, Swagger-documented
│   ├── dto/
│   │   ├── appointment-fields.ts                  # each field's rules, shared by create and edit
│   │   ├── create-appointment.dto.ts
│   │   ├── update-appointment.dto.ts
│   │   └── appointment-response.dto.ts            # start/end joined, the trip's timeZone
│   ├── entities/appointment.entity.ts             # FK with cascade, @Index tripId, @Check end after start
│   ├── services/appointments.service.ts           # writes under FOR SHARE, diff-only edits, findByTrip
│   ├── itinerary.ts                               # buildDays, compareAppointments, trip-change checks
│   └── local-time.ts                              # clock time <-> moments in a zone, skipped times, next day
├── trips/
│   ├── constants/trips.errors.ts                  # + TRIP-003, TRIP-004
│   ├── controllers/trips.controller.ts            # GET :id returns days; PATCH documents the new refusals
│   ├── dto/trip-detail-response.dto.ts            # new: Trip + days
│   ├── services/trips.service.ts                  # update in a transaction under FOR UPDATE; findItinerary
│   └── trips.module.ts                            # imports AppointmentsModule
├── common/validation/validators.ts                # + IsLocalDateTime, BlankAsNull
├── database/
│   ├── data-source.ts                             # + Appointment in the entity list
│   └── migrations/<timestamp>-CreateAppointments.ts
└── app.module.ts                                  # + AppointmentsModule

tests/unit/
├── appointments/
│   ├── local-time.unit.spec.ts
│   ├── itinerary.unit.spec.ts
│   ├── helpers/appointments-test-app.ts           # real controllers, guard and strategy; mocked services
│   ├── services/appointments.service.unit.spec.ts
│   └── controllers/appointments.controller.unit.spec.ts
├── trips/
│   ├── services/trips.service.unit.spec.ts        # transaction, TRIP-003, TRIP-004, findItinerary
│   └── controllers/trips.controller.unit.spec.ts  # days in GET :id, the new refusals
└── common/validation/validators.unit.spec.ts      # + IsLocalDateTime, BlankAsNull
```

**Structure Decision**:

- Appointments get their own module, following the layout of `trips/`, with their own error catalog as CLAUDE.md requires.
- **The two modules depend one way only**: `TripsModule` imports `AppointmentsModule`, for the trip view and the trip-change checks. `AppointmentsModule` reads trips through its own `Repository<Trip>`, so there is no module cycle.
- **The logic lives in pure files**: `local-time.ts` and `itinerary.ts` hold most of it, testable without Nest or a database. The "Today" (#5) and PDF (#6) features will reuse them.
- **Shared code**: the new validators go in `common/validation/`, next to the trips feature's. `appointment-fields.ts` reuses the text rules of `trip-fields.ts`, generalized where needed.
- **Docs**: README and CLAUDE.md are updated to describe the new module, the `APPT` prefix and the clock-time storage.

## Phase 0: Research

Done in [research.md](./research.md). No `NEEDS CLARIFICATION` was left. Main decisions:

- **R1. Clock times**: stored as `date` plus `time(0)`, never as `timestamp`. A zone change writes nothing else, and comparing clock times is comparing moments.
- **R2. Daylight saving**: `Intl` with two offsets probed around the time.
  - A skipped time is `APPT-004` on an appointment write, and `TRIP-003` on a zone change.
  - A repeated time is read as its first occurrence.
- **R3. Format**: exactly `YYYY-MM-DDTHH:MM`, with no offset and no seconds, checked by `IsLocalDateTime`.
- **R4. Types**: four English codes, checked in code, with no Postgres enum.
- **R5. Text**: required texts follow the trips' rules. Optional ones turn blank into `null`, and `null` clears them in an edit. Links must be `http(s)`, checked by `IsUrl`.
- **R6. Concurrency**: row locks on the trip, `FOR SHARE` for appointment writes and `FOR UPDATE` for trip edits. The check constraint is a backstop for start and end edits racing.
- **R7. Trip view**: `days` on `GET /trips/:id`, built in memory, with full appointments repeated on each day they cover.
- **R8. Routes**: nested under the trip, with plain string ids checked by the service.
- **R9. Refusals**: `APPT-001..004`, `TRIP-003` and `TRIP-004`, in the spec's order.
- **R10. Tests**: pure functions, services with a mocked `DataSource`, and HTTP tests, all without a database.
- **R11. Migration**: `CreateAppointments` only, additive.

## Phase 1: Design

- [data-model.md](./data-model.md): the `Appointment` entity, its columns, key, index and check, its validation and edit rules, the trip-change checks and how days are built.
- [contracts/appointments-api.md](./contracts/appointments-api.md): the three appointment endpoints, with bodies and refusals.
- [contracts/trips-api-changes.md](./contracts/trips-api-changes.md): `GET /trips/:id` with `days`, the new `PATCH` refusals and the cascade on `DELETE`.
- [contracts/errors.md](./contracts/errors.md): the six new catalog entries and the order of checks.
- [quickstart.md](./quickstart.md): how to check the feature locally, from the migration to every story, the check and the row lock.

### Constitution Check, after design

The same gates still pass. The design adds nothing beyond what the spec asks for:

- no new dependency, environment variable or runtime state;
- the only schema change is the `appointments` table;
- the trip endpoints change only by addition.

The two points worth the owner's eye are Principle VI, where appointment times are clock times rather than instants (research R1), and the trip view's size in the extreme case (research R7).

## Open Items

- **Principle VI wording (owner's call)**:
  - The constitution says "Instants are stored as `timestamptz`". This plan reads appointment times as clock times, which the spec's clarification made the source of truth, not as instants. They are stored as `date` and `time`, like the trips' calendar dates.
  - A PATCH amendment (1.0.1) could say so explicitly: "an appointment's start and end are the clock at the destination, stored as date and time and read in the trip's zone".
  - Amendments are merged by the owner, so it is proposed, not made, by this plan.
- **Validate the Docker Postgres against Neon** (carried over from the trips feature):
  - this feature adds `date + time` in a check constraint and `FOR SHARE` / `FOR UPDATE` row locks under PgBouncer's transaction mode;
  - both are standard Postgres, but they have only been exercised locally;
  - done locally only, with no production check before the MVP is ready.
- **Migrations reach Neon by 2026-12-12**: `InitSchema`, `CreateTrips` and `CreateAppointments` must run against production before the freeze of 2026-12-13. When is the owner's call.

## Complexity Tracking

No violation to justify.
