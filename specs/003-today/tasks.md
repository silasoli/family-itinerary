---
description: 'Task list for the Today Screen feature (issue #5)'
---

# Tasks: Today Screen

**Input**: Design documents from `specs/003-today/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: required. CLAUDE.md asks for the tests to be written from the spec before the code, and Principle VIII asks for unit tests without a database.

- Every test task comes before the code it covers, and its tests must fail first.
- A test that calls a function, method or DTO that does not exist yet fails at compile time. That is its first failure.

**Organization**: tasks are grouped by user story. Stories 1 to 4 are P1 and required for delivery. Story 5 is P2 and is left out if time runs short (spec).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task belongs to (US1–US5)

## Path Conventions

A single NestJS project: `src/` and `tests/unit/` at the repository root, as in [plan.md](./plan.md#project-structure).

---

## Phase 1: Setup

**Purpose**: the empty module, so that later tasks have somewhere to register things.

- [x] T001 Create an empty `TodayModule` in src/today/today.module.ts and add it to the `imports` of src/app.module.ts

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: the clock, the local-time and day helpers, the write lock, and the test helpers. Every story depends on them.

**⚠️ CRITICAL**: no story work starts before this phase is done.

### Tests first

- [x] T002 [P] Add tests to tests/unit/appointments/local-time.unit.spec.ts for two new functions (research R1). Set `process.env.TZ = 'Pacific/Kiritimati'` in this block's `beforeAll`, and restore it in `afterAll`.
  - **`localAt(moment, zone)`** returns the clock at `zone` as `YYYY-MM-DDTHH:MM`:
    - `2026-12-18T02:30:00Z` in `America/Manaus` gives `2026-12-17T22:30` (US1, scenario 8);
    - for each of the 16 zones of src/trips/constants/brazil-time-zones.ts, one minute before and at local midnight of 2026-12-20 give `2026-12-19T23:59` and `2026-12-20T00:00` (SC-003);
    - `23:59:59.999` local gives `23:59`: seconds are cut, never rounded.
  - **`previousDay(date)`**: `2027-01-01` gives `2026-12-31`, and `2028-03-01` gives `2028-02-29`.
- [x] T003 [P] Add tests to tests/unit/appointments/itinerary.unit.spec.ts for `appointmentsOn(appointments, date)` (research R3), with the spec's example appointments:
  - for every date from 2026-12-17 to 2027-01-03, it equals the `appointments` of that date in `buildDays`, same objects, same order;
  - a lodging from 2026-12-17T14:00 to 2027-01-03T12:00 is in every date, with its own start and end;
  - an appointment ending at `2026-12-18T00:00` is on 2026-12-17 only;
  - a date with no appointment gives `[]`.

### Implementation

- [x] T004 [P] Implement `localAt` and `previousDay` in src/appointments/local-time.ts, reusing the cached `formatterFor`, `clockAt` and `format`, so that T002 passes.
- [x] T005 [P] Implement `appointmentsOn` in src/appointments/itinerary.ts, reusing `covers` and `compareAppointments`, so that T003 passes. `buildDays` keeps its behavior.
- [x] T006 [P] Create `Clock` in src/common/clock.ts: an `@Injectable()` class with `now(): Date` returning `new Date()` (research R1).
- [x] T007 [P] Create src/common/database/itinerary-lock.ts (research R5):
  - export `ITINERARY_WRITE_LOCK`, one fixed integer;
  - export `lockItineraryWrites(manager)`, which runs `SELECT pg_advisory_xact_lock($1)` with it through `manager.query`.
  - A comment says why the lock comes before any row lock: the opposite order can deadlock.
- [x] T008 [P] Extend tests/unit/appointments/helpers/mock-data-source.ts:
  - add `query` to `MockManager`, resolving to `[]` by default;
  - add `callOrder(manager)`, which lists the manager's method names in invocation order, from `mock.invocationCallOrder`, so tests can check that the lock comes first.
- [x] T009 Create `TodayService` in src/today/services/today.service.ts and `TodayController` in src/today/controllers/today.controller.ts, with no routes yet (depends on T001 and T006).
  - **Service**: injects `Repository<Trip>`, `AppointmentsService` and `Clock`.
  - **Controller**: `@Controller('today')`, `@UseGuards(AuthJwtGuard)`, `@ApiTags('Today')`, `@ApiBearerAuth()` and `@ApiUnauthorizedResponse`.
  - **Module**: in src/today/today.module.ts, `TypeOrmModule.forFeature([Trip])` and `AppointmentsModule` in `imports`, the controller, and `TodayService` and `Clock` as providers.
- [x] T010 Create the test helpers in tests/unit/today/helpers/ (depends on T009). They are not test files: jest only runs `*.unit.spec.ts`.
  - **tests/unit/today/helpers/today-fixtures.ts**:
    - `exampleTrip()` and the six `exampleAppointments()` of the spec's examples, as the database returns them;
    - `recifeTrip()` and its appointments for User Story 4;
    - built with `aTrip` and `anAppointment` of the existing helpers.
  - **tests/unit/today/helpers/today-test-app.ts**: a Nest app with `configureApp()`, the real `TodayController`, `AuthJwtGuard`, and `AuthJwtStrategy` with the test `JWT_SECRET`, plus a mocked `TodayService`. It reuses `tokens` from tests/unit/trips/helpers/trips-test-app.ts.

**Checkpoint**: T002 and T003 pass, and `npm run test:unit` is green.

---

## Phase 3: User Story 1 - See the day of the trip in progress (Priority: P1) 🎯 MVP

**Goal**: `GET /today` during a trip returns the trip, today's date and current time at the destination, today's appointments and the next one.

**Independent Test**: with the clock fixed at 2026-12-20T11:00 in Salvador, `GET /today` returns `in_progress`, the four appointments of the 20th and the next appointment "Almoço no Mercado Modelo".

### Tests for User Story 1 (write first, see them fail)

- [x] T011 [P] [US1] Write tests in tests/unit/today/today.unit.spec.ts for the pure functions of src/today/today.ts, with the T010 fixtures:
  - **`tripState(trip, date)`**: `upcoming` on 2026-12-16, `in_progress` on 2026-12-17 and 2027-01-03, `ended` on 2027-01-04.
  - **`nextAppointment(appointments, now)`**, US1 scenarios 1–7 and 10:
    - at `2026-12-20T11:00` it is "Almoço no Mercado Modelo", not the tour in progress;
    - at `12:30` it is still "Almoço", and at `12:31` it is "Jantar na Barra";
    - at `22:30` it is "Praia do Forte", on the 21st;
    - at `2026-12-17T06:00` it is "Voo GRU → SSA", and at `08:20` it is "Pousada do Farol";
    - at `2027-01-03T13:00` it is `null`;
    - two appointments starting in the same minute give the first by end, then title, then registration;
    - free time is returned like any other type.
  - **`todayOfTrip(trip, appointments, now)`** for a trip in progress gives:
    - `status` `in_progress`, the trip, `date` (the first ten characters of `now`), `now`, `appointmentsOn(…, date)` and the next appointment;
    - when the next one falls on today, the same object in both places;
    - a trip with no appointments gives `[]` and `null` (scenario 9).
- [x] T012 [P] [US1] Write tests in tests/unit/today/services/today.service.unit.spec.ts, with `Clock` fixed, the trips repository and `AppointmentsService.findByTrip` mocked, and `process.env.TZ` set to `Pacific/Kiritimati` for the suite and restored afterwards:
  - `Clock.now` is called once per call of `find()`;
  - each trip reads that moment in its own zone: the Manaus trip at `2026-12-18T02:30Z` gives `date` `2026-12-17` and `now` `2026-12-17T22:30` (scenario 8);
  - `findByTrip` is called only for the trip that comes back;
  - two calls read the data twice: nothing is cached (FR-010).
- [x] T013 [P] [US1] Write `GET /today` tests in tests/unit/today/controllers/today.controller.unit.spec.ts with the T010 app:
  - **Success**: 200 with every field of [contracts/today-api.md](./contracts/today-api.md) for `in_progress`, and appointments as full objects with `timeZone`.
  - **Session** (scenario 12): no token, or an expired or wrongly signed one, gives `401 AUTH-003`, and the service is not called.
  - **Unknown parameter**: `?dia=2026-12-20` gives `400 VAL-001` with "O campo dia não é permitido.", and the service is not called (FR-012).

### Implementation for User Story 1

- [x] T014 [US1] Create src/today/today.ts with `TodayStatus`, `TodayResult`, `tripState`, `nextAppointment` and `todayOfTrip` for a trip in progress, so that T011 passes (depends on T004 and T005).
  - The result follows data-model.md `Today.status`, `Today.trip`, `Today.date`, `Today.now`, `Today.appointments` and `Today.nextAppointment`.
  - The next appointment's start is compared as `YYYY-MM-DDTHH:MM` text with `now` (research R3).
- [x] T015 [P] [US1] Create the DTOs (depends on T014):
  - **`TodayQueryDto`** in src/today/dto/today-query.dto.ts, with no fields yet: with the global `ValidationPipe`, any query parameter is refused (research R6).
  - **`TodayResponseDto`** in src/today/dto/today-response.dto.ts, built from a `TodayResult`:
    - the fields of data-model.md `Today.status`, `Today.trip`, `Today.date`, `Today.now`, `Today.appointments` and `Today.nextAppointment`;
    - `trip` as `TripResponseDto`, and appointments as `AppointmentResponseDto` with the trip's `timeZone`;
    - Swagger `@ApiProperty` with `enum` for `status`, and `nullable: true` where data-model.md allows `null`.
- [x] T016 [US1] Implement `TodayService.find()` in src/today/services/today.service.ts so that T012 passes:
  1. read `Clock.now()` once;
  2. load every trip;
  3. classify each with `tripState(trip, localAt(now, trip.timeZone).slice(0, 10))`;
  4. take the first trip in progress by `compareTrips`;
  5. load its appointments with `findByTrip`, and return `todayOfTrip`.
  - With no trip in progress, return `status` `none` for now. User Story 2 adds trips yet to start, and User Story 4 adds the choice among several in progress.
- [x] T017 [US1] Add `GET /today` to src/today/controllers/today.controller.ts, taking `@Query() query: TodayQueryDto` and returning `TodayResponseDto`, so that T013 passes.
  - Swagger: `@ApiOperation`, `@ApiOkResponse`, and `@ApiBadRequestResponse` for `VAL-001`.

**Checkpoint**: during a trip, `GET /today` answers the first screen. Every US1 scenario passes.

---

## Phase 4: User Story 2 - Open the app before a trip, or with none (Priority: P1)

**Goal**: with no trip in progress, `GET /today` brings the next trip to start, or answers `none`, never an error.

**Independent Test**: at 2026-12-15T10:00, `GET /today` returns `upcoming` with "Voo GRU → SSA" as the next appointment. At 2027-01-04T00:00, with no other trip, it returns `none` with `null` fields and `[]`.

### Tests for User Story 2 (write first, see them fail)

- [x] T018 [P] [US2] Add tests to tests/unit/today/today.unit.spec.ts, US2 scenarios 1–6:
  - **`todayOfTrip` for a trip yet to start**: `status` `upcoming`, `appointments` `[]`, and the next appointment is the trip's first one (scenario 1), or `null` if it has none (scenario 3).
  - **`chooseTrip(states)`**:
    - a trip in progress wins over one yet to start;
    - among trips yet to start, the first by `compareTrips` (scenarios 2 and 4);
    - ended trips never come back (scenario 5).
  - **`NO_TRIP`**: `status` `none`, `trip`, `date`, `now` and `nextAppointment` `null`, and `appointments` `[]` (scenarios 5 and 6).
- [x] T019 [P] [US2] Add tests to tests/unit/today/services/today.service.unit.spec.ts:
  - at `2026-12-15T13:00Z`, the example trip comes back as `upcoming`, and `findByTrip` is called for it only;
  - at `2027-01-04T03:00Z` (00:00 in Salvador) with no other trip, `none`, and `findByTrip` is not called;
  - with no trips at all, `none`.
- [x] T020 [P] [US2] Add tests to tests/unit/today/controllers/today.controller.unit.spec.ts: 200 with the `upcoming` and `none` shapes of [contracts/today-api.md](./contracts/today-api.md), every field present.

### Implementation for User Story 2

- [x] T021 [US2] Add `chooseTrip`, the `upcoming` branch of `todayOfTrip`, and `NO_TRIP` to src/today/today.ts, so that T018 passes. They follow data-model.md `Today.status`, `Today.appointments` and `Today.nextAppointment` for `upcoming` and `none`.
- [x] T022 [US2] Use `chooseTrip` in `TodayService.find()` in src/today/services/today.service.ts, loading appointments only for the chosen trip, so that T019 and T020 pass.

**Checkpoint**: `GET /today` answers on every day, before, during and after a trip.

---

## Phase 5: User Story 3 - One trip at a time (Priority: P1)

**Goal**: trips share at most the day of change and never start on the same day (`TRIP-005`), even when two family members save at the same time.

**Independent Test**: with the example trip, registering 2027-01-02 to 2027-01-10 gives `400 TRIP-005`, and 2027-01-03 to 2027-01-07 gives `201`.

### Tests for User Story 3 (write first, see them fail)

- [x] T023 [P] [US3] Write tests in tests/unit/trips/trip-dates.unit.spec.ts for `datesConflict(a, b)`, in both argument orders. With the example trip (2026-12-17 to 2027-01-03), US3 scenarios 1–5 and 7:
  - **Conflicts**:
    - 2027-01-02 to 2027-01-10;
    - 2026-12-22 to 2026-12-23;
    - the same dates.
  - **No conflict**: 2027-01-03 to 2027-01-07, and 2026-12-10 to 2026-12-17.
  - **One-day trips**:
    - 2027-01-03 to 2027-01-03 conflicts with a trip starting 2027-01-03;
    - it does not conflict with the example trip, which ends that day;
    - two one-day trips on the same date conflict.
- [x] T024 [P] [US3] Add tests to tests/unit/trips/services/trips.service.unit.spec.ts, with the mock of T008:
  - **Create**:
    - `TRIP-002` is thrown before any query;
    - otherwise, inside a transaction, `query` (the lock) comes before any read (`callOrder`), then the other trips are read with `startDate <= endDate` and `endDate >= startDate`;
    - a conflict throws `TRIP-005` and saves nothing;
    - no conflict saves (scenarios 1–5 and 10).
  - **Update**:
    - the lock comes before the `pessimistic_write` read;
    - `TRIP-005` only when `startDate` or `endDate` changes, after `TRIP-004`, with the trip itself excluded, and nothing updated (scenario 6);
    - an edit of only the name, the destination or the zone reads no other trip (scenario 8).
- [x] T025 [P] [US3] Add tests to tests/unit/trips/controllers/trips.controller.unit.spec.ts:
  - `TRIP-005` thrown by the service reaches the client as `400` with its catalog body, on `POST` and `PATCH`;
  - an invalid detail with conflicting dates gives only `VAL-001`, and the service is not called (scenario 11).

### Implementation for User Story 3

- [x] T026 [P] [US3] Add `DATES_CONFLICT` (`TRIP-005`, 400) to src/trips/constants/trips.errors.ts, with the message of [contracts/errors.md](./contracts/errors.md).
- [x] T027 [P] [US3] Create `datesConflict` in src/trips/trip-dates.ts, following the rule of data-model.md on `Trip.startDate` and `Trip.endDate` (one trip at a time), so that T023 passes.
- [x] T028 [US3] Change `TripsService` in src/trips/services/trips.service.ts so that T024 passes (depends on T007, T026 and T027):
  - **`create`**: check `TRIP-002`, then in `dataSource.transaction`:
    1. `lockItineraryWrites`;
    2. read the trips that may conflict (`LessThanOrEqual`, `MoreThanOrEqual`);
    3. `TRIP-005` if `datesConflict`;
    4. save.
  - **`update`**: `lockItineraryWrites` first. Then, after `tripChangeRefusal`, when a date changed, the same read with `Not(id)`, and `TRIP-005`.
- [x] T029 [US3] Document `TRIP-005` in the `@ApiBadRequestResponse` of `POST` and `PATCH` in src/trips/controllers/trips.controller.ts, so that T025 passes.

**Checkpoint**: two trips can no longer overlap beyond the day of change. The trips tests are green.

---

## Phase 6: User Story 4 - The day one trip ends and the next begins (Priority: P1)

**Goal**: on the day of change, Today follows the day, and appointments of different trips never cross in time (`APPT-005`, `TRIP-006`).

**Independent Test**: with the example trip and Recife, `GET /today` at 2027-01-03T10:00 returns the example trip, and at 12:31 Recife. Adding to Recife an appointment from 11:30 to 12:00 gives `400 APPT-005`.

### Tests for User Story 4 (write first, see them fail)

- [x] T030 [P] [US4] Write tests in tests/unit/appointments/crossing.unit.spec.ts for src/appointments/crossing.ts, with the T010 fixtures:
  - **`intervalOf(start, end, zone)`**: the first moment of each end (`toMoments(…)[0]`).
  - **`crosses(a, b)`**:
    - true when `aStart < bEnd` and `bStart < aEnd`;
    - false when one ends exactly when the other starts.
  - **`crossingRefusal(appointments, zone, others, error)`**: `others` are the appointments of other trips, each with its trip's zone. It returns `error` for the first crossing, else `null`. US4:
    - scenario 5: 11:30–12:00 against the Pousada gives the error, and 12:00–12:20 gives `null`;
    - scenario 6: the lunch moved to 14:30–15:30 against the flight gives the error;
    - scenario 7: the 13:45–14:15 appointment read in `America/Noronha` crosses the lunch read in `America/Bahia`, and in `America/Recife` it does not.
- [x] T031 [P] [US4] Add tests to tests/unit/today/today.unit.spec.ts for `chooseTrip` with several trips in progress, US4 scenarios 1–4:
  - **The example trip**, which has something left to start, comes back at `2027-01-03T10:00` and `12:30`.
  - **Recife** comes back:
    - at `12:31`;
    - at `00:00` when the example trip has nothing left that day;
    - at `23:00`, when neither has anything left: the last by `compareTrips`.
  - **Across zones**: a Manaus trip ending 2027-01-03 and a Bahia trip starting 2027-01-04 are both in progress at `2027-01-04T03:30Z`, and the same rule picks one.
- [x] T032 [P] [US4] Add tests to tests/unit/today/services/today.service.unit.spec.ts: with two trips in progress, `findByTrip` is called for both, and the result follows `chooseTrip`.
- [x] T033 [P] [US4] Add tests to tests/unit/appointments/services/appointments.service.unit.spec.ts:
  - **The lock**: on `create` and `update`, `query` comes before the `pessimistic_read` read (`callOrder`). `remove` takes no advisory lock.
  - **The neighbors**: read with `tripId` not equal to the trip, `startDate <= nextDay(trip.endDate)` and `endDate >= previousDay(trip.startDate)`.
  - **`APPT-005`**:
    - thrown after `APPT-003` (an appointment outside the trip that would also cross gives `APPT-003`);
    - nothing is saved or updated (scenarios 5, 6 and 8);
    - an appointment that only touches a neighbor's is saved (scenario 5).
  - **Same trip**: an appointment overlapping one of its own trip is saved (scenario 9).
- [x] T034 [P] [US4] Add tests to tests/unit/trips/services/trips.service.unit.spec.ts:
  - a zone change whose appointments would cross a neighbor's throws `TRIP-006`, after `TRIP-005`, and nothing is updated (scenario 7);
  - a change of dates only does not read the neighbors' appointments.
- [x] T035 [P] [US4] Add controller tests:
  - in tests/unit/appointments/controllers/appointments.controller.unit.spec.ts, `APPT-005` thrown by the service reaches the client as `400` on `POST` and `PATCH`;
  - in tests/unit/trips/controllers/trips.controller.unit.spec.ts, `TRIP-006` does the same on `PATCH`.

### Implementation for User Story 4

- [x] T036 [P] [US4] Add the catalog entries of [contracts/errors.md](./contracts/errors.md):
  - `CROSSES_OTHER_TRIP` (`APPT-005`, 400) to src/appointments/constants/appointments.errors.ts;
  - `APPOINTMENTS_CROSS_IN_NEW_ZONE` (`TRIP-006`, 400) to src/trips/constants/trips.errors.ts.
- [x] T037 [P] [US4] Create src/appointments/crossing.ts with `intervalOf`, `crosses` and `crossingRefusal`, following the rule of data-model.md on `Appointment` (no crossing between trips), each appointment read in its own `Trip.timeZone`, so that T030 passes.
- [x] T038 [US4] Change `AppointmentsService` in src/appointments/services/appointments.service.ts so that T033 passes (depends on T007, T036 and T037):
  - add `findNeighborAppointments(trip, manager)`, which returns the neighbors' appointments with their trips' zones;
  - in `create` and `update`, call `lockItineraryWrites` before `lockTrip`;
  - after `appointmentTimesRefusal`, throw `APPT-005` from `crossingRefusal`.
- [x] T039 [US4] Change `TripsService.update` in src/trips/services/trips.service.ts so that T034 passes: when the zone changes, after `TRIP-005`, read the trip's appointments and `findNeighborAppointments`, and throw `TRIP-006` from `crossingRefusal` with the new zone (depends on T028 and T038).
- [x] T040 [US4] In src/today/today.ts, make `chooseTrip` pick among trips in progress the first by `compareTrips` with a next appointment, else the last. In src/today/services/today.service.ts, load the appointments of every trip in progress. Together they make T031 and T032 pass.
- [x] T041 [US4] Document `APPT-005` on `POST` and `PATCH` in src/appointments/controllers/appointments.controller.ts, and `TRIP-006` on `PATCH` in src/trips/controllers/trips.controller.ts, so that T035 passes.

**Checkpoint**: Stories 1 to 4 pass. This is the delivery for 2026-12-15.

---

## Phase 7: User Story 5 - Preview Today for another moment (Priority: P2)

**Goal**: `GET /today?at=…` answers as if the clock at every trip's destination read that moment.

**Independent Test**: with the clock at 2026-12-15T10:00, `GET /today?at=2026-12-20T12:31` returns `in_progress` with the next appointment "Jantar na Barra". `?at=2026-12-20` answers as at `T00:00`.

### Tests for User Story 5 (write first, see them fail)

- [x] T042 [P] [US5] Add tests to tests/unit/common/validation/validators.unit.spec.ts (research R6):
  - **`IsPreviewMoment`**:
    - accepts `2026-12-20`, `2026-12-20T12:31` and `2028-02-29T23:59`;
    - refuses `2026-12-20T12:31:00`, `2026-12-20T12:31-03:00`, `2026-12-20T12:31Z`, `20/12/2026`, `2026-12-20T24:00` and `2027-02-30` with the format message;
    - refuses `1999-12-31` and `2100-01-01` with the year message.
  - **`BlankAsAbsent`**: turns `''` and `'  '` into `undefined`, and leaves other values as they are.
- [x] T043 [P] [US5] Add tests to tests/unit/today/services/today.service.unit.spec.ts, US5 scenarios 1–4:
  - **With `at`**:
    - `Clock.now` is not called;
    - every trip uses `at` as its local clock;
    - `2026-12-20T12:31` gives "Jantar na Barra", and `2026-12-20` answers as `2026-12-20T00:00`;
    - `2027-01-04` gives `none`;
    - a moment during a trip of 2025 gives it `in_progress`.
- [x] T044 [P] [US5] Add tests to tests/unit/today/controllers/today.controller.unit.spec.ts, US5 scenarios 5–7:
  - a valid `at` reaches the service;
  - each invalid value of T042 gives `400 VAL-001` with its Portuguese message, and the service is not called;
  - `?at=` and `?at=%20` reach the service as `undefined`;
  - `?at=2026-12-20&at=2026-12-21` reaches the service as `2026-12-21`.

### Implementation for User Story 5

- [x] T045 [P] [US5] Implement `IsPreviewMoment` and `BlankAsAbsent` in src/common/validation/validators.ts, reusing `calendarYear` and `isLocalDateTime`, with the messages of data-model.md for the preview moment, so that T042 passes.
- [x] T046 [US5] Add `at` to `TodayQueryDto` in src/today/dto/today-query.dto.ts (depends on T045):
  - the rules of data-model.md for the preview moment: `BlankAsAbsent`, a `ValidateIf` on `undefined`, then `IsPreviewMoment`;
  - `@ApiPropertyOptional` with both formats as examples.
- [x] T047 [US5] Change `TodayService.find(at?)` in src/today/services/today.service.ts, and pass `query.at` from src/today/controllers/today.controller.ts, so that T043 and T044 pass. A date alone becomes `T00:00`.

**Checkpoint**: every story passes.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T048 [P] Update CLAUDE.md:
  - **Pitfall**: trip and appointment writes call `lockItineraryWrites` before any row lock, because the opposite order can deadlock. Deletes do not take it.
  - **Decision**: trips share at most the day of change (`TRIP-005`), and appointments of different trips never cross in time (`APPT-005`, `TRIP-006`).
  - **Decision**: Today reads the clock once, through `Clock`, and each trip's zone decides its date.
- [X] T049 [P] Update README.md:
  - a "Today" section with `GET /today`, its `at` parameter, and a link to specs/003-today/contracts/today-api.md;
  - the new refusals on the trip and appointment endpoints;
  - src/today/ in the project structure.
- [X] T050 Run the package.json scripts `typecheck`, `lint:check`, `format:check`, `test:unit`, `test:hooks`, `test:scripts` and `build` from the repository root. All must pass.
- [X] T051 Run [quickstart.md](./quickstart.md) against the local Docker Postgres, then delete the test rows:
  - sections 1–7: no schema change, every Today answer, `TRIP-005`, the day of change, and the advisory lock with two sessions;
  - time `GET /today` for a 30-day trip with 200 appointments: under 300 ms (SC-001).

  Local only: nothing runs against production.

- [X] T052 Have the `reviewer` subagent compare the diff with specs/003-today/spec.md and CLAUDE.md. Fix what it reports, rerun T050, and show its report.
- [ ] T053 Commit on `feat/5-today` with a message ending in `(#5)` and at most 72 characters in total, then:
  1. push;
  2. open the PR in English with `Closes #5`;
  3. move the issue #5 card to "Em revisão".

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: needs T001. It blocks every story.
- **User Story 1 (Phase 3)**: needs Phase 2.
- **User Story 2 (Phase 4)**: needs US1. It extends the same src/today/ files.
- **User Story 3 (Phase 5)**: needs Phase 2 only. It touches only trips files, so it can run alongside US1 and US2.
- **User Story 4 (Phase 6)**:
  - needs US2, because T040 changes `chooseTrip`;
  - needs US3, because T039 builds on T028's `update` and both edit trips.errors.ts.
- **User Story 5 (Phase 7)**: needs US1. It can run after US2, alongside US3 and US4, except where it shares src/today/services/today.service.ts with T040.
- **Polish (Phase 8)**: needs every story that ships.

### Within Phase 2

- T004, T005, T006, T007 and T008 are independent.
- T002 → T004, and T003 → T005.
- T001 and T006 → T009 → T010.

### Within each story

The tests (all [P]) come first and must fail. Then the catalog entries and pure functions ([P]), the services, and the routes and Swagger docs.

## Parallel Opportunities

- **Phase 2**:
  - the tests T002 and T003;
  - the implementation T004, T005, T006, T007 and T008.
- **Across stories**: US3 (trips files) alongside US1 and US2 (src/today/).
- **Each story**:
  - its test tasks: T011/T012/T013, T018/T019/T020, T023/T024/T025, T030–T035 and T042/T043/T044;
  - its pure parts: T015 alongside T016, T026/T027, T036/T037, and T045.
- **Polish**: T048 and T049.

## Parallel Example: User Story 1

```bash
# Write the three test files of User Story 1 together, then watch them fail:
Task: "T011 pure Today tests in tests/unit/today/today.unit.spec.ts"
Task: "T012 TodayService tests in tests/unit/today/services/today.service.unit.spec.ts"
Task: "T013 GET /today tests in tests/unit/today/controllers/today.controller.unit.spec.ts"
```

## Parallel Example: User Stories 1 and 3

```bash
# Different modules, so one developer can take each:
Task: "T014 today.ts in src/today/today.ts"            # US1
Task: "T027 datesConflict in src/trips/trip-dates.ts"  # US3
```

---

## Implementation Strategy

### MVP first

1. Phases 1 and 2: the foundation.
2. Phase 3 (US1), then Phase 4 (US2). Stop and validate: the first screen works on every day, before, during and after the trip.
3. Phase 5 (US3) and Phase 6 (US4). The spec requires stories 1 to 4 for delivery, so the MVP for 2026-12-15 is those four.
4. Phase 7 (US5) only if time allows. Without it, the query DTO of T015 stays empty and still refuses every parameter.

### Incremental delivery

- Each story ends at a checkpoint with `npm run test:unit` green. It can be checked locally with the matching quickstart section.
- There is a single PR at the end (T053), because the feature is one issue (#5).
- No migration: the PR can merge any day before 2026-12-13, when only fixes ship.

## Notes

- [P] tasks touch different files and depend on no unfinished task.
- Every test task cites the spec scenarios it covers.
- Every implementing task cites data-model.md for the constraints it enforces:
  - `Today.<field>`;
  - `Trip.startDate` and `Trip.endDate`, for the date rule;
  - the rule on `Appointment`;
  - the preview moment.
- The plan's Open Items stay open, as the owner's call:
  - trips already in the database;
  - a later exclusion constraint;
  - validating the Docker Postgres against Neon.
- Do not read `.env`. Local runs use the Docker Postgres and explicit environment variables (CLAUDE.md and project memory).

## Implementation notes

What changed from the tasks as written, during `/speckit-implement`:

- **`today.ts` names**: `noTrip()` is a function rather than a `NO_TRIP` constant, so no answer shares a list. `chooseTrip` takes candidates `{ trip, now, appointments }` from the start, and `tripsToLoad` picks which trips' appointments the service reads. This settles finding U1 of `/speckit-analyze`.
- **T031, T032 and T040** were written and implemented with User Story 2: the rule for several trips in progress lives in the same `chooseTrip`, and writing it twice would have been waste. Their tests did not fail first.
- **The preview message (T045)**: a value that is not a date or a date and time gets the format message, even when its year is out of range too (finding U2).
- **Repeated query parameters (T044)**: the test showed that `hpp` had no effect under Express 5, which parses `req.query` again at each read. `configureApp()` in src/bootstrap.ts now pins one parsed copy before `hpp`, with a test in tests/unit/bootstrap.unit.spec.ts. That fixes the constitution's protection against parameter pollution (Principle VII), which was not working before this feature.
- **Appointment edits** read the other trips' appointments only when the start or the end changes. Times that did not change already passed the check when they were written.
- **Extra coverage** (finding C1): `TodayService` writes nothing (FR-011), every member gets the same answer (FR-002), and a parametrized test runs every day from 2026-12-15 to 2027-01-04 (SC-005).
- **T051** ran against the local Docker Postgres and the built API, with every check of sections 3–7 passing (54 of them). The 200-appointment trip for SC-001 was written straight into the database, since creating it through the API would hit the global throttle of 100 requests a minute. `GET /today` answered in 28 ms at the median and 43 ms at most, over 30 requests. The test rows were deleted afterwards.
- **T052**: the `reviewer` found no behavior that breaks the spec, and two gaps in the tests, both now covered. An appointment edit that changes only its start or only its end and crosses another trip is refused with `APPT-005` (FR-014), and a mutation of that check now fails the tests. `localAt` goes back to the day before during the hour São Paulo repeated in 2019 (spec, edge cases). Its third note is the one above: the tests of T031, T032 and T040 did not fail first.
- **Analyze findings K1, I1 and I2**, fixed in the docs after T052. The plan now records the scope beyond the must-have as a Principle III deviation in Complexity Tracking. It uses the `today.ts` names the code has. data-model.md, research.md and the plan say that Today loads the appointments of every trip in progress, or else of the first trip yet to start.
