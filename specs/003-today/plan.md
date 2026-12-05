# Implementation Plan: Today Screen

**Branch**: `feat/5-today` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/003-today/spec.md` (issue #5)

## Summary

The app's first screen asks `GET /today`, which always answers `200` with a status, at most one trip, today's date and the current time at its destination, today's appointments and the next appointment. With no trip in progress, it brings the next trip to start. The request may carry a preview moment. Two rules keep the answer unambiguous: trips share at most the day of change, and appointments of different trips never cross in time.

The feature adds a `today` module and changes the trips and appointments modules:

- **Endpoint**: `GET /today`, guarded, with one optional query parameter `at` validated by a query DTO, so any other parameter is refused (research R6, R8).
- **Time**:
  - one reading of an injectable `Clock` per request, turned into each trip's local clock by a new `localAt` in `local-time.ts` (R1);
  - the choice of the trip, today's list and the next appointment are pure functions, compared as `YYYY-MM-DDTHH:MM` text (R2, R3).
- **One trip at a time**: `TRIP-005` on trip create and date edits, from a pure predicate (R4).
- **No crossing**: `APPT-005` on appointment writes and `TRIP-006` on zone edits, comparing moments in each trip's zone (R7).
- **Consistency**: every trip and appointment write takes one transaction-scoped advisory lock before any row lock (R5).
- **Schema**: unchanged, no migration (R10).

Decisions and the alternatives rejected are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.7 on Node.js 22 (22.23.2 locally: ICU 78.2, tzdata 2026a)

**Primary Dependencies**:

- NestJS 11 (`@nestjs/common`, `@nestjs/core`, `@nestjs/passport` with `passport-jwt`, `@nestjs/swagger`, `@nestjs/typeorm`);
- TypeORM 0.3.31 with `pg` 8.23.1;
- `class-validator` 0.14.4 and `class-transformer` 0.5.

No new dependency. Time zone rules come from `Intl`, and the lock is a built-in Postgres function.

**Storage**: Postgres, 16 locally through `docker-compose.yml`, Neon in production. No table, column, index or constraint changes, and there is no migration.

**Testing**:

- Jest with ts-jest, and supertest for the HTTP-level unit tests. All of it runs without a database (`npm run test:unit`, in CI).
- The clock is a provider replaced in tests, and the time suites run with `process.env.TZ` far from UTC.
- The advisory lock and the neighbor queries are checked by hand against the Docker Postgres ([quickstart.md](./quickstart.md), section 7).

**Target Platform**: a Vercel serverless function (`src/serverless.ts`) in production, and the Nest server (`src/main.ts`) locally. Both go through `configureApp()`.

**Project Type**: a web service (REST API) whose only client is the family's Android app (an Expo APK).

**Performance Goals**: Today answers in under 300 ms locally for a 30-day trip with 200 appointments (SC-001). That is one query for the trips and one for the appointments of each trip loaded (one, or two on a day of change), and the rest in memory.

**Constraints**:

- zero cost and serverless, with no state between requests;
- every user-facing text in Brazilian Portuguese;
- no zone other than each trip's may decide a day or an hour: not the server's, not the phone's, not Postgres's;
- no migration: from 2026-12-13 none runs against production, and only fixes ship;
- transaction-scoped locks only, since Neon's pooler runs PgBouncer in transaction mode.

**Scale/Scope**:

- Data: a handful of family members, tens of trips, and up to a few hundred appointments per trip.
- Code: 1 new endpoint and 4 changed ones, no table, and about 20 source and test files touched.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Principle                               | Gate                                                                                                                                                                                                                                                                                                                                                                                     | Status                             |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| I. Family Only                          | `GET /today` requires a valid session (`AuthJwtGuard`). Every trip counts, whoever registered it. "One trip at a time" is read as the family's, not a person's: no owner, role or participant is added.                                                                                                                                                                                  | Pass                               |
| II. Minimal, Private Data               | Nothing new is stored. Today is computed at each request.                                                                                                                                                                                                                                                                                                                                | Pass                               |
| III. Deadline-Driven Scope              | The "Today" endpoint is a must-have. The owner chose to go past its literal wording: today's list, the next trip to start, one trip at a time with the day of change, and the preview (P2, left out if late). Each piece is the smallest that works: no migration, no new dependency, pure functions. Nothing is hard-coded to the December 2026 trip.                                   | Deviation, see Complexity Tracking |
| IV. AI With Human Confirmation          | Not touched.                                                                                                                                                                                                                                                                                                                                                                             | N/A                                |
| V. Stable Contract for the Android App  | `GET /today` is new. Its one query parameter is validated, and any other is refused (`VAL-001`). Its answer always has the same fields. The trip and appointment endpoints only gain refusals (`TRIP-005`, `TRIP-006`, `APPT-005`), all from the catalog with Portuguese messages. Everything is documented in Swagger.                                                                  | Pass                               |
| VI. Explicit Schema, Explicit Time      | No schema change. "Today" and each day boundary use the trip's zone, read from one clock reading. The answer returns the trip's zone with every time. Comparisons between trips use moments in each trip's own zone.                                                                                                                                                                     | Pass                               |
| VII. Serverless-Safe, Zero-Cost Runtime | Work finishes within the request. The advisory lock is transaction-scoped and released at commit. No new environment variable, file, dependency or background work. `TodayModule` is wired through `AppModule`, so it applies to both entry points.                                                                                                                                      | Pass                               |
| VIII. Tested and Green Before Merge     | Unit tests without a database are written from the spec before the code. They cover the success paths, every refusal and the boundaries: 23:59 and 00:00 in each of the 16 zones, the first and last day of a trip, the day of change, touching and crossing appointments across zones, and same-start trips. The process's zone is set far from UTC in the time suites. CI stays green. | Pass                               |

Development workflow: issue #5, branch `feat/5-today`, Spec Kit flow. Before the PR, the `reviewer` subagent compares the diff with `spec.md` and CLAUDE.md.

One deviation, from Principle III, is justified in Complexity Tracking. Notes for the PR:

- **The trips and appointments code changes**:
  - `TripsService.create` runs in a transaction for the first time;
  - `TripsService.update` gains `TRIP-005` and `TRIP-006`;
  - `AppointmentsService.create` and `update` gain `APPT-005`;
  - all four take the advisory lock first.
  - Their tests change with them.
- **CLAUDE.md** gains:
  - a pitfall: trip and appointment writes take `lockItineraryWrites` before any row lock, because the opposite order can deadlock;
  - a decision: trips share at most the day of change (`TRIP-005`), and appointments of different trips never cross (`APPT-005`, `TRIP-006`);
  - a decision: Today reads the clock once, through `Clock`, and each trip's zone decides its date.
- **README**: the `today` module and `GET /today`.

## Project Structure

### Documentation (this feature)

```text
specs/003-today/
├── spec.md
├── plan.md                         # this file
├── research.md                     # Phase 0
├── data-model.md                   # Phase 1
├── quickstart.md                   # Phase 1
├── contracts/
│   ├── today-api.md                # GET /today
│   ├── itinerary-api-changes.md    # TRIP-005, TRIP-006, APPT-005 on existing endpoints
│   └── errors.md                   # the three new catalog entries and the order of checks
├── checklists/
│   └── requirements.md
└── tasks.md                        # Phase 2 (/speckit-tasks), not created here
```

### Source Code (repository root)

```text
src/
├── today/                                          # new module
│   ├── today.module.ts                             # forFeature([Trip]), AppointmentsModule, Clock
│   ├── controllers/today.controller.ts             # GET /today, guarded, Swagger-documented
│   ├── dto/
│   │   ├── today-query.dto.ts                      # at?: IsPreviewMoment, BlankAsAbsent
│   │   └── today-response.dto.ts                   # status, trip, date, now, appointments, nextAppointment
│   ├── services/today.service.ts                   # one Clock reading, loads trips and candidates' appointments
│   └── today.ts                                    # tripState, nextAppointment, chooseTrip, tripsToLoad, todayOfTrip, noTrip (pure)
├── common/
│   ├── clock.ts                                    # Clock provider: now()
│   ├── database/itinerary-lock.ts                  # ITINERARY_WRITE_LOCK, lockItineraryWrites(manager)
│   └── validation/validators.ts                    # + IsPreviewMoment, BlankAsAbsent
├── appointments/
│   ├── constants/appointments.errors.ts            # + APPT-005
│   ├── crossing.ts                                 # moment intervals, crossingRefusal (pure)
│   ├── itinerary.ts                                # + appointmentsOn
│   ├── local-time.ts                               # + localAt, previousDay
│   ├── controllers/appointments.controller.ts      # documents APPT-005
│   └── services/appointments.service.ts            # lock first, APPT-005, findNeighborAppointments
├── trips/
│   ├── constants/trips.errors.ts                   # + TRIP-005, TRIP-006
│   ├── trip-dates.ts                               # datesConflict (pure)
│   ├── controllers/trips.controller.ts             # documents TRIP-005, TRIP-006
│   └── services/trips.service.ts                   # create in a transaction; lock first; TRIP-005, TRIP-006
└── app.module.ts                                   # + TodayModule

tests/unit/
├── today/
│   ├── today.unit.spec.ts                          # choice of the trip, list, next appointment, every scenario
│   ├── helpers/today-test-app.ts                   # real controller, guard and strategy; mocked service
│   ├── services/today.service.unit.spec.ts         # one Clock call, preview, which appointments are loaded
│   └── controllers/today.controller.unit.spec.ts   # AUTH-003, VAL-001, the answer's shape per status
├── appointments/
│   ├── crossing.unit.spec.ts
│   ├── local-time.unit.spec.ts                     # + localAt at 23:59 and 00:00 in the 16 zones
│   ├── itinerary.unit.spec.ts                      # + appointmentsOn
│   ├── services/appointments.service.unit.spec.ts  # lock order, APPT-005
│   └── controllers/appointments.controller.unit.spec.ts
├── trips/
│   ├── trip-dates.unit.spec.ts
│   ├── services/trips.service.unit.spec.ts         # transaction on create, lock order, TRIP-005, TRIP-006
│   └── controllers/trips.controller.unit.spec.ts
└── common/validation/validators.unit.spec.ts       # + IsPreviewMoment, BlankAsAbsent
```

**Structure Decision**:

- **Today gets its own module**, following the layout of `trips/` and `appointments/`. It reads the other two and is read by none, so the dependencies stay one way: `today` imports `appointments`, and `trips` imports `appointments`.
- **The logic lives in pure files**: `today.ts`, `trip-dates.ts`, `crossing.ts`, and the additions to `local-time.ts` and `itinerary.ts`. They are testable without Nest or a database, and the day's PDF (#6) can reuse `appointmentsOn`.
- **The cross-trip query** (`findNeighborAppointments`) lives in `AppointmentsService`, which `TripsService` already uses. The lock helper lives in `common/`, so neither module imports the other's internals.
- **No new error catalog**: Today refuses only with `AUTH-003` and `VAL-001`, which exist. The new entries belong to `TRIP_ERRORS` and `APPOINTMENT_ERRORS`.

## Phase 0: Research

Done in [research.md](./research.md). No `NEEDS CLARIFICATION` was left. Main decisions:

- **R1. Clock**: a `Clock` provider read once per request, and `localAt(moment, zone)` cut to the minute. Tests fix the clock and move the process's zone.
- **R2. Choice of the trip**: pure, per FR-004. Among trips in progress, the first in list order with something left to start, else the last. Otherwise, the first trip yet to start.
- **R3. Today's list and the next appointment**: `appointmentsOn`, shared with the trip view's rules. The next appointment is the first whose start text is `>= now`.
- **R4. One trip at a time**: `datesConflict` in code, checked on create and on date edits. An exclusion constraint was rejected for now: it needs a migration and fails on existing overlaps.
- **R5. Concurrency**: `pg_advisory_xact_lock` with one key, first in every trip and appointment write. It is safe under PgBouncer's transaction mode.
- **R6. Preview**: `?at=` in a query DTO, so unknown parameters are refused. A date alone means `T00:00`.
- **R7. No crossing**: moment intervals in each trip's zone, against the neighbor trips within a day on each side.
- **R8. Module and answer**: `GET /today` in a new module. The answer is always `200`, with `status` `in_progress`, `upcoming` or `none`.
- **R9. Tests**: pure functions, services with a mocked `DataSource`, and HTTP tests, all without a database.
- **R10. No migration**.

## Phase 1: Design

- [data-model.md](./data-model.md): the computed Today object, the states of a trip, the choice of the trip, the preview moment's rules, the two new rules on `Trip` and `Appointment`, and the locks.
- [contracts/today-api.md](./contracts/today-api.md): `GET /today`, its query, its three answer shapes and its refusals.
- [contracts/itinerary-api-changes.md](./contracts/itinerary-api-changes.md): the new refusals on `POST /trips`, `PATCH /trips/:id` and the appointment writes.
- [contracts/errors.md](./contracts/errors.md): `TRIP-005`, `TRIP-006`, `APPT-005`, the new `VAL-001` messages and the order of checks.
- [quickstart.md](./quickstart.md): how to check the feature locally, from the preview moment to the day of change and the advisory lock.

### Constitution Check, after design

The same gates still pass. The design adds nothing beyond what the spec asks for:

- no new dependency, environment variable, table or runtime state;
- the existing endpoints change only by gaining refusals.

Two points are worth the owner's eye:

- **Every itinerary write is now serialized** by one lock (research R5). For a family this costs nothing noticeable, and it is what makes `TRIP-005` and `APPT-005` hold under concurrent requests.
- **Scope beyond the must-have** (Principle III): stories 3 and 4 protect trips after December 2026, not the December trip, which has no day of change. They are P1 by the owner's decision, justified in Complexity Tracking. Story 5 (preview) is P2.

## Open Items

- **Trips already in the database**: the rules apply only to new writes. A trip created during local tests that overlaps another stays as it is. Today still picks one of them (FR-004), and the next date edit of either must resolve the overlap. Production has no family data yet.
- **An exclusion constraint for `TRIP-005`** (research R4): possible after the trip, when migrations run again. It would make the rule hold even for writes outside the API.
- **Validate the Docker Postgres against Neon** (carried over): this feature adds `pg_advisory_xact_lock` under PgBouncer's transaction mode. It is standard Postgres, checked locally only, with no production check before the MVP is ready.
- **Ship before 2026-12-13**: no migration is needed, but from that date only fixes ship (Principle III).

## Complexity Tracking

| Violation                                                                                                                                                                                                                                                                                | Why Needed                                                                                                                                                                                                                                                                                        | Simpler Alternative Rejected Because                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Principle III: stories 3 and 4 (one trip at a time, the day of change) and story 5 (the preview) go beyond the must-have, "a Today endpoint that returns the next appointment of the trip in progress". The December 2026 trip has no day of change, so stories 3 and 4 do not serve it. | The owner made stories 3 and 4 P1 in the spec's clarifications. Every trip belongs to the whole family, so Today shows one trip, and that holds only if trips cannot overlap. The project continues after the trip (Principle III). Story 5 is P2 and ships only if stories 1–4 are done in time. | Today alone, with overlapping trips still allowed: Today would need a rule of its own to pick one of two overlapping trips, a rule the family did not ask for, and overlaps would stay possible. The added cost is small: no migration, no new dependency, pure functions, and everything ships before 2026-12-13. |
