---
description: 'Task list for the Appointments by Day feature (issue #4)'
---

# Tasks: Appointments by Day

**Input**: Design documents from `specs/002-appointments/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: required. CLAUDE.md asks for the tests written from the spec before the code, and Principle VIII for unit tests without a database.

- Every test task comes before the code it covers, and its tests must fail first.
- A test that calls a function, method or DTO that does not exist yet fails at compile time; that is its first failure.

**Organization**: tasks are grouped by user story. All five stories are P1 and required for delivery (spec), and they are implemented in the spec's order.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task belongs to (US1–US5)

## Path Conventions

A single NestJS project: `src/` and `tests/unit/` at the repository root, as in [plan.md](./plan.md#project-structure).

---

## Phase 1: Setup

**Purpose**: the empty module, so that later tasks have somewhere to register things.

- [x] T001 Create an empty `AppointmentsModule` in src/appointments/appointments.module.ts and add it to the `imports` of src/app.module.ts

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: the time rules, the new validators, the refusal catalog entries, the `appointments` table and the test helpers. Every story depends on them.

**⚠️ CRITICAL**: no story work starts before this phase is done.

### Tests first

- [x] T002 [P] Add tests to tests/unit/common/validation/validators.unit.spec.ts for the two new decorators (research R3 and R5):
  - **`IsLocalDateTime`**:
    - accepts `2026-12-17T08:10`, the leap day `2028-02-29T23:59` and `2027-01-04T00:00`;
    - refuses `2026-12-17T24:00`, `2026-12-17T10:60`, `2027-02-30T10:00`, `2026-12-17T08:10:00`, `2026-12-17T08:10-03:00`, `2026-12-17T08:10Z`, `2026-12-17 08:10`, `17/12/2026 08:10`, `' 2026-12-17T08:10'`, a number and `null`, all with the message it is given.
  - **`BlankAsNull`**:
    - turns `''`, `' '` and `'\t\n'` into `null`;
    - leaves `null`, `'ABC123'` and a number as they are.
- [x] T003 [P] Write tests in tests/unit/appointments/local-time.unit.spec.ts for src/appointments/local-time.ts (research R1 and R2):
  - **`toMoments(local, zone)`**: every row of the table in research R2:
    - none for `2018-11-04T00:30` and `2018-11-04T00:00` in `America/Sao_Paulo`;
    - one for `2018-11-04T01:00` there, and for `2018-11-04T00:30` in `America/Bahia`;
    - two, earliest first, for `2019-02-16T23:30` in `America/Sao_Paulo`;
    - `2026-12-18T02:30Z` for `2026-12-17T22:30` in `America/Manaus`.
  - **`existsInZone(local, zone)`**: `false` exactly when `toMoments` is empty.
  - **`nextDay(date)`**: `2026-12-31` gives `2027-01-01`, and `2028-02-28` gives `2028-02-29`.
  - **`splitLocal` and `joinLocal`**:
    - `2026-12-17T08:10` splits into `2026-12-17` and `08:10`;
    - `2026-12-17` with the database time `08:10:00` joins into `2026-12-17T08:10`.
- [x] T004 [P] Write tests in tests/unit/appointments/entities/appointment.entity.unit.spec.ts that read TypeORM's `getMetadataArgsStorage()` for `Appointment`, against data-model.md:
  - **Table**: the table name is `appointments`.
  - **Columns**: the type, length or precision, and nullability of `Appointment.id`, `Appointment.tripId`, `Appointment.type`, `Appointment.title`, `Appointment.startDate`, `Appointment.startTime`, `Appointment.endDate`, `Appointment.endTime`, `Appointment.place`, `Appointment.address`, `Appointment.bookingCode`, `Appointment.notes`, `Appointment.link`, `Appointment.createdAt` and `Appointment.updatedAt`.
  - **Relations and constraints**:
    - a many-to-one relation to `Trip` with `onDelete: 'CASCADE'` and join column `tripId` (FR-019);
    - an index on `tripId`;
    - the check `CHK_appointments_end_after_start` with the expression `("endDate" + "endTime") > ("startDate" + "startTime")`.

### Implementation

- [x] T005 [P] Add the new catalog entries to src/appointments/constants/appointments.errors.ts and src/trips/constants/trips.errors.ts, with the ids, statuses and messages of [contracts/errors.md](./contracts/errors.md):
  - create `APPOINTMENT_ERRORS` in src/appointments/constants/appointments.errors.ts:
    - `NOT_FOUND`, `APPT-001`, 404;
    - `END_NOT_AFTER_START`, `APPT-002`, 400;
    - `OUTSIDE_TRIP`, `APPT-003`, 400;
    - `TIME_MISSING_IN_ZONE`, `APPT-004`, 400.
  - add to `TRIP_ERRORS` in src/trips/constants/trips.errors.ts:
    - `TIME_MISSING_IN_NEW_ZONE`, `TRIP-003`, 400;
    - `APPOINTMENTS_OUTSIDE_DATES`, `TRIP-004`, 400.
- [x] T006 [P] Create `APPOINTMENT_TYPES` in src/appointments/constants/appointment-types.ts with the four codes of data-model.md for `Appointment.type` (`transport`, `lodging`, `meal_or_tour`, `free_time`), `as const`, with a type for them (research R4).
- [x] T007 [P] Implement `IsLocalDateTime(options)` and `BlankAsNull()` in src/common/validation/validators.ts, reusing the calendar check of `IsCalendarDate`, so that T002 passes.
- [x] T008 [P] Implement src/appointments/local-time.ts so that T003 passes:
  - `toMoments` probes the zone's offset 12 hours before and after, with `Intl.DateTimeFormat` and `formatToParts` (research R2);
  - `existsInZone`, `nextDay` (with `Date.UTC`), `splitLocal` and `joinLocal`;
  - no other dependency.
- [x] T009 [P] Move the field builders shared by trips and appointments from src/trips/dto/trip-fields.ts to src/common/validation/fields.ts:
  - the builder that composes `ApiProperty`, the edit-time `ValidateIf` and the rules;
  - the required one-line text rule set (`Trim`, `IsNotEmpty`, `IsString`, `MaxCodePoints`, `IsSingleLine`), taking its limit as a parameter.
  - Keep every export of trip-fields.ts and its behavior: the trips tests must stay green without changes (research R5).
- [x] T010 Create the `Appointment` entity in src/appointments/entities/appointment.entity.ts so that T004 passes.
  - **Columns**: the columns, types, lengths, nullability and defaults of data-model.md for `Appointment.id`, `Appointment.tripId`, `Appointment.type`, `Appointment.title`, `Appointment.startDate`, `Appointment.startTime`, `Appointment.endDate`, `Appointment.endTime`, `Appointment.place`, `Appointment.address`, `Appointment.bookingCode`, `Appointment.notes`, `Appointment.link`, `Appointment.createdAt` and `Appointment.updatedAt`.
  - **Typing**: dates and times are typed as `string` (research R1), and the optional texts as `string | null`.
  - **Constraints**:
    - export the check name as a constant, and declare it with `@Check`;
    - `@ManyToOne(() => Trip, { onDelete: 'CASCADE' })` with `@JoinColumn({ name: 'tripId' })`;
    - `@Index()` on `tripId`.
  - **Registration**: register `Appointment` and `Trip` with `TypeOrmModule.forFeature` in src/appointments/appointments.module.ts, and add `Appointment` to the `entities` list in src/database/data-source.ts (depends on T001).
- [x] T011 Generate the migration with `npm run migration generate CreateAppointments` against the local Postgres (`docker compose up -d`), into src/database/migrations/, then format it with Prettier (depends on T010).
  - **Review** the SQL against data-model.md: the table `appointments`, `date`, `time(0)` and `varchar` columns, the nullable optional columns, `timestamptz` defaults, the foreign key to `trips(id)` with `ON DELETE CASCADE`, the index on `"tripId"` and the named check. The `trips` table must not change.
  - **Round trip**: run `migration:run`, `migration:revert` and `migration:run` again on the local database.
  - **Nothing left**: check that a second `migration generate` finds no changes.
- [x] T012 [P] Create `AppointmentResponseDto` in src/appointments/dto/appointment-response.dto.ts (depends on T008 and T010).
  - **Fields**: those of the `Appointment` object in [contracts/appointments-api.md](./contracts/appointments-api.md), with Swagger `@ApiProperty` examples, and `nullable: true` on the optional fields.
  - **Constructor** `(appointment, timeZone)`:
    - joins `startDate`/`startTime` and `endDate`/`endTime` into `start` and `end` with `joinLocal`;
    - returns absent details as `null`;
    - sets the trip's `timeZone` (FR-014).
- [x] T013 Create `AppointmentsService` in src/appointments/services/appointments.service.ts, injecting `DataSource`, and `AppointmentsController` in src/appointments/controllers/appointments.controller.ts, with no routes yet (depends on T010).
  - **Controller**: `@Controller('trips/:tripId/appointments')`, `@UseGuards(AuthJwtGuard)`, `@ApiTags('Appointments')`, `@ApiBearerAuth()` and `@ApiUnauthorizedResponse`.
  - **Module wiring**: register both in src/appointments/appointments.module.ts and export the service. Add `AppointmentsModule` to the `imports` of src/trips/trips.module.ts (plan, Structure Decision).
- [x] T014 Create the test helpers in tests/unit/appointments/helpers/ (depends on T012 and T013). They are not test files: jest only runs `*.unit.spec.ts`.
  - **tests/unit/appointments/helpers/appointments-test-app.ts**: a Nest app with `configureApp()`, the real `AppointmentsController`, `AuthJwtGuard`, and `AuthJwtStrategy` with the test `JWT_SECRET`, plus a mocked `AppointmentsService`.
    - It reuses `tokens`, `MEMBER`, `OTHER_MEMBER`, `TRIP_ID` and `aTrip()` from tests/unit/trips/helpers/trips-test-app.ts.
    - It adds `APPOINTMENT_ID` and an `anAppointment(overrides)` factory: the flight of spec User Story 1, scenario 1.
  - **tests/unit/appointments/helpers/mock-data-source.ts**: a `DataSource` mock whose `transaction(cb)` calls `cb(manager)`.
    - The `EntityManager` mock exposes `findOne`, `find`, `create`, `save`, `update` and `delete`.
    - It records the `lock` option each call is given, so tests can check the lock mode.

**Checkpoint**: T002–T004 pass, `npm run test:unit` is green, and the `appointments` table exists locally.

---

## Phase 3: User Story 1 - Add an appointment to a trip (Priority: P1) 🎯 MVP

**Goal**: a logged-in family member adds an appointment to a trip, with every refusal from the catalog.

**Independent Test**: `POST /trips/:tripId/appointments` with valid details returns 201 with the appointment and the trip's time zone. Every invalid input returns the right catalog refusal and saves nothing.

### Tests for User Story 1 (write first, see them fail)

- [x] T015 [P] [US1] Write tests in tests/unit/appointments/itinerary.unit.spec.ts for `appointmentTimesRefusal(trip, start, end)`, which returns the `APPOINTMENT_ERRORS` entry to throw, or `null`. The trip is the example trip, 2026-12-17 to 2027-01-03 in `America/Bahia`.
  - **Accepted** (`null`):
    - scenarios 1, 2 and 3;
    - a start at `2026-12-17T00:00`;
    - an end at `2027-01-04T00:00`;
    - the repeated time `2019-02-16T23:30` in a São Paulo trip of 2019.
  - **`APPT-002`**: an end equal to the start, and an end before it (scenario 4).
  - **`APPT-003`**: a start at `2026-12-16T23:00` and an end at `2027-01-04T00:30` (scenario 5), and the return flight from `2027-01-03T23:30` to `2027-01-04T02:00` (clarification).
  - **`APPT-004`**: `2018-11-04T00:30` as the start or the end in a São Paulo trip of 2018. The same time is accepted in a Bahia trip.
  - **Order**: `APPT-004` before `APPT-002` before `APPT-003` (FR-020).
- [x] T016 [P] [US1] Write `create` tests in tests/unit/appointments/services/appointments.service.unit.spec.ts, with the T014 data source mock:
  - **The lock**: the trip is read inside a transaction with `lock: { mode: 'pessimistic_read' }` (research R6).
  - **The trip**: a malformed trip id throws `TRIP-001` without any query, and an unknown one throws `TRIP-001` without saving (scenario 12).
  - **The times**: each refusal of `appointmentTimesRefusal` is thrown without saving.
  - **Saving**:
    - a valid appointment is saved with `start` and `end` split into their four columns, and optional details as `null` (scenarios 1, 9 and 10);
    - it is returned with the trip's time zone.
- [x] T017 [P] [US1] Write `POST /trips/:tripId/appointments` tests in tests/unit/appointments/controllers/appointments.controller.unit.spec.ts with the T014 helper, covering spec User Story 1 scenarios 1–13:
  - **Success**:
    - 201 with the flight and its `timeZone` (scenario 1);
    - texts arrive at the service trimmed;
    - `notes: ""`, `"   "` and `null` arrive as `null`, and left-out optional details as `undefined` or `null` (scenarios 9 and 10).
  - **Session** (scenario 13): no token, an expired or wrongly signed one, or one without a `sub` gives `401 AUTH-003`, and the service is not called.
  - **`400 VAL-001`**, one Portuguese message per problem (data-model.md), and the service is not called:
    - `type`, `title`, `start` or `end` missing, `null`, `""` or only whitespace (scenario 6);
    - a type outside the four (scenario 7);
    - `start` or `end` in another format or at a time that does not exist (scenario 8);
    - a title over 100 code points or with a line break;
    - a place over 150, an address over 200, a booking code over 100, notes over 2000, and a line break in the place, the address or the booking code. Notes may have line breaks.
    - links `www.pousada.com.br`, `javascript:alert(1)` and `ftp://x.com` (scenario 11);
    - an extra `preco` field, and `timeZone`;
    - no title together with an invalid type gives both messages in one refusal.
  - **Service refusals**: `TRIP-001`, `APPT-002`, `APPT-003` and `APPT-004` thrown by the service reach the client as they are (scenarios 4, 5 and 12).

### Implementation for User Story 1

- [x] T018 [US1] Create src/appointments/dto/appointment-fields.ts and `CreateAppointmentDto` in src/appointments/dto/create-appointment.dto.ts, with the builders of T009 and the rules and Portuguese messages of data-model.md (depends on T006, T007 and T009).
  - **Fields covered**: `Appointment.type`, `Appointment.title`, `Appointment.startDate` and `Appointment.startTime` (as `start`), `Appointment.endDate` and `Appointment.endTime` (as `end`), `Appointment.place`, `Appointment.address`, `Appointment.bookingCode`, `Appointment.notes` and `Appointment.link`.
  - **Required**: `type`, `title`, `start` and `end`.
  - **Optional texts**: `Trim`, then `BlankAsNull`, then `IsOptional`, then the rules.
  - **Link**: `IsUrl({ protocols: ['http', 'https'], require_protocol: true })` (research R5).
  - **Docs**: Swagger `@ApiProperty` on every field.
- [x] T019 [US1] Implement `appointmentTimesRefusal` in src/appointments/itinerary.ts with `existsInZone` and `nextDay`, comparing `YYYY-MM-DDTHH:MM` strings (research R1), so that T015 passes (depends on T005 and T008).
- [x] T020 [US1] Implement `AppointmentsService.create(tripId, dto)` in src/appointments/services/appointments.service.ts so that T016 passes. It returns `{ appointment, timeZone }`.
  1. `TRIP-001` when `isUUID(tripId)` fails.
  2. In `dataSource.transaction`, read the trip with `pessimistic_read`, and answer `TRIP-001` when it is missing.
  3. Run `appointmentTimesRefusal`.
  4. Save with the trip id set (`Appointment.tripId`, data-model.md).
- [x] T021 [US1] Add `POST /trips/:tripId/appointments` (201) to src/appointments/controllers/appointments.controller.ts, returning `AppointmentResponseDto`, so that T017 passes.
  - The `:tripId` param is a plain string (research R8).
  - Swagger: `@ApiOperation`, `@ApiCreatedResponse`, and responses for 400 and 404 with the ids of [contracts/appointments-api.md](./contracts/appointments-api.md).

**Checkpoint**: appointments can be added. Every refusal of User Story 1 comes from the catalog.

---

## Phase 4: User Story 2 - See the trip day by day (Priority: P1)

**Goal**: opening a trip returns every day of it, each with its appointments in order.

**Independent Test**: with a trip holding appointments on different days, `GET /trips/:id` returns `days` from the start date to the end date, each appointment under every day it covers, in the spec's order. `GET /trips` is unchanged.

### Tests for User Story 2 (write first, see them fail)

- [x] T022 [P] [US2] Add tests to tests/unit/appointments/itinerary.unit.spec.ts:
  - **`compareAppointments`**:
    - orders by start (scenario 3);
    - then by end;
    - then by title in pt-BR, ignoring case and accents;
    - then by `createdAt` (scenario 4).
  - **`buildDays(trip, appointments)`**:
    - every date from start to end, in order, including days with no appointments (scenarios 1 and 8);
    - the lodging from `2026-12-17T14:00` to `2026-12-19T12:00` appears on the 17th, the 18th and the 19th, first on the 18th and the 19th (scenario 5);
    - a dinner ending at `2026-12-18T00:00` appears only on the 17th (scenario 6);
    - an appointment from `2026-12-17T22:30` to `23:30` in a Manaus trip stays on the 17th (scenario 2);
    - a trip that crosses the new year lists `2026-12-31` then `2027-01-01`.
- [x] T023 [P] [US2] Add service tests to tests/unit/appointments/services/appointments.service.unit.spec.ts and tests/unit/trips/services/trips.service.unit.spec.ts:
  - **In tests/unit/appointments/services/appointments.service.unit.spec.ts**: `findByTrip(tripId, manager?)` reads the appointments with `where: { tripId }`, through the given manager when there is one.
  - **In tests/unit/trips/services/trips.service.unit.spec.ts**: first add mocks of `AppointmentsService` and the T014 `DataSource` to the testing module. Then test `findItinerary(id)`:
    - a malformed id throws `TRIP-001` without querying;
    - an unknown id throws `TRIP-001`;
    - otherwise it returns the trip and the days built from `findByTrip`.
- [x] T024 [P] [US2] Add `GET /trips/:id` and `GET /trips` tests to tests/unit/trips/controllers/trips.controller.unit.spec.ts, after adding `findItinerary` to the mocked service in tests/unit/trips/helpers/trips-test-app.ts:
  - **The trip view**: 200 with the trip's details and `days`, each appointment in the shape of [contracts/trips-api-changes.md](./contracts/trips-api-changes.md), with its `timeZone`.
  - **Any family member**: a token with another `sub` gets the same trip (scenario 7).
  - **Service refusals**: `404 TRIP-001` passed through (scenario 9).
  - **Session**: `401 AUTH-003`.
  - **The list**: `GET /trips` still returns trips with no `days` (scenario 10).

### Implementation for User Story 2

- [x] T025 [US2] Implement and export `compareAppointments` and `buildDays` in src/appointments/itinerary.ts, so that T022 passes.
  - **Order**: the one in data-model.md "Days of a trip", on the joined `start` and `end`, `Appointment.title` (`Intl.Collator('pt-BR', { sensitivity: 'base' })`) and `Appointment.createdAt`.
  - **Coverage**: an appointment's last day is its `Appointment.endDate`, or the day before when `Appointment.endTime` is `00:00`.
- [x] T026 [US2] Implement `AppointmentsService.findByTrip(tripId, manager?)` in src/appointments/services/appointments.service.ts, and `TripsService.findItinerary(id)` in src/trips/services/trips.service.ts, so that T023 passes.
  - `TripsService` now injects `AppointmentsService` and `DataSource`.
  - `findItinerary` returns `{ trip, days }`.
- [x] T027 [US2] Create `TripDetailResponseDto` in src/trips/dto/trip-detail-response.dto.ts: the `TripResponseDto` fields plus `days`, each with `date` and `appointments` as `AppointmentResponseDto` built with the trip's zone. Document it in Swagger.
  - Make `GET /trips/:id` in src/trips/controllers/trips.controller.ts call `findItinerary` and return it, so that T024 passes.
  - `GET /trips` stays as it is.

**Checkpoint**: User Stories 1 and 2 work together. The app can add appointments and show the trip day by day.

---

## Phase 5: User Story 3 - Correct an appointment (Priority: P1)

**Goal**: change any subset of an appointment's details, with the edit rules of the spec.

**Independent Test**: `PATCH /trips/:tripId/appointments/:id` with one field changes only that field. `{}` or the same values change nothing, not even `updatedAt`. `null` clears an optional detail. Invalid input refuses the edit without touching the appointment.

### Tests for User Story 3 (write first, see them fail)

- [x] T028 [P] [US3] Add `update` tests to tests/unit/appointments/services/appointments.service.unit.spec.ts:
  - **The lock**: the trip is read with `pessimistic_read` inside a transaction.
  - **Not found**:
    - `TRIP-001` for a malformed or unknown trip id (scenario 9);
    - `APPT-001` for a malformed appointment id without querying, an unknown one, and one of another trip, which is looked up by `{ id, tripId }` (scenario 8).
  - **The merged times**: the times checks run on the appointment as it would be after the edit:
    - a new end before the saved start throws `APPT-002` (scenario 3);
    - moving both times after the trip throws `APPT-003` (scenario 4);
    - a time skipped in the trip's zone throws `APPT-004`.
  - **What is written**:
    - only the changed details: a new title writes only `title` (scenario 1), and a new `start` writes `startDate` and `startTime` together, even when the date stays (research R6);
    - changing `type` is written (scenario 2);
    - `null` clears an optional detail (scenario 5).
  - **No change**: `{}` or the saved values call no `update`, and return the appointment as it is (scenario 7).
  - **The race**:
    - a `QueryFailedError` with code `23514` and constraint `CHK_appointments_end_after_start` becomes `APPT-002`;
    - any other error is rethrown.
  - **Reload**: after an `update`, the appointment is reloaded and returned with the trip's time zone.
- [x] T029 [P] [US3] Add `PATCH /trips/:tripId/appointments/:id` tests to tests/unit/appointments/controllers/appointments.controller.unit.spec.ts:
  - **Success**: 200 with the edited appointment, and 200 for `{}`.
  - **Required details**: `title`, `type`, `start` or `end` sent as `null`, `""` or `"   "` gives `400 VAL-001` with the "Informe…" message (scenario 6).
  - **Optional details**: sent as `null`, `""` or `"   "`, they arrive at the service as `null`. Left out, they arrive as `undefined`.
  - **Other `VAL-001` cases**:
    - an unknown field;
    - an invalid body on unknown ids gives `VAL-001` without calling the service (FR-020 order).
  - **Service refusals**: `TRIP-001`, `APPT-001`, `APPT-002`, `APPT-003` and `APPT-004` are passed through.
  - **Session**: `401 AUTH-003`.

### Implementation for User Story 3

- [x] T030 [US3] Create `UpdateAppointmentDto` in src/appointments/dto/update-appointment.dto.ts with the rules of data-model.md for every field of T018 and the "Edits" table:
  - required details are optional only when absent (`ValidateIf(value !== undefined)`), so that `null`, `""` and whitespace are refused as missing;
  - optional details keep `Trim`, `BlankAsNull` and `IsOptional`, so that `null` reaches the service and clears them.
- [x] T031 [US3] Implement `AppointmentsService.update(tripId, id, dto)` in src/appointments/services/appointments.service.ts, so that T028 passes:
  1. Read the trip under `pessimistic_read` (`TRIP-001`).
  2. Load the appointment by `{ id, tripId }` (`APPT-001`).
  3. Merge the sent fields, and run `appointmentTimesRefusal` on the result.
  4. Compute the changed details, a changed `start` or `end` as both its columns. If there are none, return the appointment as it is: `Appointment.updatedAt` (data-model.md) moves only on a write.
  5. Otherwise `update` the changed columns only, and map the check violation to `APPT-002` (research R6).
  6. Reload.
- [x] T032 [US3] Add `PATCH /trips/:tripId/appointments/:id` to src/appointments/controllers/appointments.controller.ts, returning `AppointmentResponseDto`, with Swagger responses for 400, 401 and 404, so that T029 passes.

**Checkpoint**: appointments can be corrected in place.

---

## Phase 6: User Story 4 - Delete an appointment (Priority: P1)

**Goal**: delete an appointment for good.

**Independent Test**: `DELETE /trips/:tripId/appointments/:id` returns 204. After it, the appointment is gone from the trip's days, and deleting it again gives `404 APPT-001`.

### Tests for User Story 4 (write first, see them fail)

- [x] T033 [P] [US4] Add `remove` tests to tests/unit/appointments/services/appointments.service.unit.spec.ts:
  - **Success**: a delete by `{ id, tripId }` affecting one row resolves (scenario 1).
  - **`TRIP-001`**: a malformed or unknown trip id throws it (scenario 3).
  - **`APPT-001`**:
    - a malformed appointment id throws it without querying;
    - a delete affecting no row throws it: deleted already, or of another trip (scenario 2).
- [x] T034 [P] [US4] Add `DELETE /trips/:tripId/appointments/:id` tests to tests/unit/appointments/controllers/appointments.controller.unit.spec.ts:
  - 204 with an empty body;
  - `404 TRIP-001` and `404 APPT-001` passed through;
  - `401 AUTH-003`.

### Implementation for User Story 4

- [x] T035 [US4] Implement `AppointmentsService.remove(tripId, id)` in src/appointments/services/appointments.service.ts, so that T033 passes:
  1. Check the trip (`TRIP-001`).
  2. Delete by `{ id, tripId }`.
  3. `APPT-001` when the appointment id is malformed or no row is affected.
- [x] T036 [US4] Add `DELETE /trips/:tripId/appointments/:id` (204) to src/appointments/controllers/appointments.controller.ts, with Swagger responses for 401 and 404, so that T034 passes.

**Checkpoint**: appointments can be deleted.

---

## Phase 7: User Story 5 - Keep a trip and its appointments together (Priority: P1)

**Goal**: trip edits keep appointments in place, and deleting a trip deletes its appointments.

**Independent Test**:

- A change of a trip's time zone keeps every appointment's `start` and `end`.
- A zone that skips an appointment's time is refused with `TRIP-003`.
- Dates that leave an appointment outside are refused with `TRIP-004`.
- Deleting the trip removes its appointments: the entity metadata (T004) and the quickstart show it.

### Tests for User Story 5 (write first, see them fail)

- [x] T037 [P] [US5] Add tests to tests/unit/appointments/itinerary.unit.spec.ts for `tripChangeRefusal(appointments, next, changed)`, which returns the `TRIP_ERRORS` entry to throw, or `null`:
  - **A zone change**: from `America/Sao_Paulo` to `America/Manaus` with a tour at `2026-12-20T10:00`, `null` (scenario 1).
  - **`TRIP-003`**: a 2018 Bahia trip with an appointment at `2018-11-04T00:30` moving to `America/Sao_Paulo` (scenario 3).
  - **`TRIP-004`**: the end moved to `2026-12-31` with an appointment on `2027-01-02` (scenario 3 of the dates).
  - **Accepted**:
    - the end moved to `2027-01-02`, where the appointment fits (scenario 4);
    - the start earlier and the end later (scenario 5);
    - the end moved to `2027-01-03` with a dinner ending at `2027-01-04T00:00`.
  - **Order**: `TRIP-003` comes before `TRIP-004` (FR-020a).
  - **What is checked**: nothing is checked for a part that did not change. A name-only edit gives `null`, and the time check runs only when the zone changes.
- [x] T038 [P] [US5] Adapt the `update` tests in tests/unit/trips/services/trips.service.unit.spec.ts to the transaction, through the T014 `DataSource` mock, and add tests:
  - **The lock**: the trip is read with `lock: { mode: 'pessimistic_write' }` (research R6).
  - **Loading appointments**: they are loaded with `findByTrip(id, manager)` only when the zone or a date changes, not for a name-only edit.
  - **New refusals**: `TRIP-003` and `TRIP-004` are thrown before any write, after `TRIP-002`.
  - **Existing behavior**: every existing `update` test keeps passing:
    - partial writes;
    - no write when nothing changes;
    - `TRIP-001` and `TRIP-002`;
    - the race on `CHK_trips_end_not_before_start`.
- [x] T039 [P] [US5] Add `PATCH /trips/:id` tests to tests/unit/trips/controllers/trips.controller.unit.spec.ts:
  - 200 for a change of the time zone;
  - `400 TRIP-003` and `400 TRIP-004` thrown by the service reach the client as they are.

### Implementation for User Story 5

- [x] T040 [US5] Implement `tripChangeRefusal` in src/appointments/itinerary.ts with the rules of data-model.md "Trip edits", for `Trip.timeZone`, `Trip.startDate` and `Trip.endDate` (its "Changes to `Trip`"), so that T037 passes.
- [x] T041 [US5] Rewrite `TripsService.update(id, dto)` in src/trips/services/trips.service.ts to run in `dataSource.transaction`, so that T038 passes (depends on T026):
  1. Read the trip with `pessimistic_write` (`TRIP-001`).
  2. Merge the fields and check `TRIP-002`.
  3. When the zone or a date changes, load the appointments with `findByTrip(id, manager)` and throw what `tripChangeRefusal` returns.
  4. Write the changed columns, keeping the `CHK_trips_end_not_before_start` mapping, and reload.
- [x] T042 [US5] Update the Swagger docs in src/trips/controllers/trips.controller.ts, so that T039 passes:
  - **`PATCH /trips/:id`**: describe `TRIP-003` and `TRIP-004`, and that a zone change keeps appointment times.
  - **`DELETE /trips/:id`**: say that it deletes the trip's appointments too ([contracts/trips-api-changes.md](./contracts/trips-api-changes.md)).

**Checkpoint**: all five stories work, and the feature is complete for delivery.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [x] T043 [P] Update CLAUDE.md:
  - **Pitfall**: appointment times are a `date` and a `time` column, never `timestamp`, which `pg` and TypeORM turn into a `Date` in the process's zone (research R1).
  - **Decision**: an appointment's time is the destination's clock, read in the trip's current zone, so a zone change keeps it.
  - **Errors**: add the `APPT` prefix to the list.
- [x] T044 [P] Update README.md:
  - an "Appointments" section with the three endpoints, the trip view's `days`, and a link to specs/002-appointments/contracts/appointments-api.md;
  - the project structure with src/appointments/.
- [x] T045 Run the package.json scripts `typecheck`, `lint:check`, `format:check`, `test:unit`, `test:hooks`, `test:scripts` and `build` from the repository root. All must pass.
- [x] T046 Run [quickstart.md](./quickstart.md) against the local Docker Postgres, then delete the test rows:
  - the migration, its key, index and check;
  - every scenario of section 4, the Manaus trip with the API under `TZ=Asia/Tokyo` included;
  - the check and the row lock of section 5.

  Local only: nothing runs against production.

- [x] T047 Have the `reviewer` subagent compare the diff with specs/002-appointments/spec.md and CLAUDE.md. Fix what it reports, rerun T045, and show its report.
- [ ] T048 Commit on `feat/4-appointments` with a message ending in `(#4)` and at most 72 characters in total, then:
  1. push;
  2. open the PR in English with `Closes #4`;
  3. move the issue #4 card to "Em revisão".

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: needs T001. It blocks every story.
- **User Story 1 (Phase 3)**: needs Phase 2.
- **User Stories 2–5 (Phases 4–7)**: need Phase 2.
  - The appointments service and the HTTP layers are mocked, so they need nothing from earlier stories to be tested, with one exception: User Story 5's `TripsService.update` (T041) calls `findByTrip`, which arrives in User Story 2 (T026).
  - They edit the same files (itinerary.ts, the two services, the two controllers and their spec files), so they run one after the other, in the spec's order.
- **Polish (Phase 8)**: needs every story.

### Within Phase 2

- T005, T006, T007, T008 and T009 are independent.
- T002 → T007, T003 → T008, and T004 → T010.
- T010 → T011, T012 and T013, and T008 → T012.
- T012 and T013 → T014.

### Within each story

The tests (all [P]) come first and must fail. Then the DTO (US1, US3), the pure function (US1, US2, US5), the service method and the route.

## Parallel Opportunities

- **Phase 2 tests**: T002, T003 and T004, in three files.
- **Phase 2 implementation**: T005, T006, T007, T008 and T009. T012 can run alongside T011.
- **Each story**:
  - its pure-function, service and HTTP tests: T015/T016/T017, T022/T023/T024, T028/T029, T033/T034 and T037/T038/T039;
  - in User Story 1, T018 and T019 (DTO and pure function, different files).
- **Polish**: T043 and T044.

## Parallel Example: User Story 1

```bash
# Write the three test files of User Story 1 together, then watch them fail:
Task: "T015 appointmentTimesRefusal tests in tests/unit/appointments/itinerary.unit.spec.ts"
Task: "T016 create tests in tests/unit/appointments/services/appointments.service.unit.spec.ts"
Task: "T017 POST tests in tests/unit/appointments/controllers/appointments.controller.unit.spec.ts"

# Then the DTO and the pure function together:
Task: "T018 CreateAppointmentDto in src/appointments/dto/create-appointment.dto.ts"
Task: "T019 appointmentTimesRefusal in src/appointments/itinerary.ts"
```

## Parallel Example: Phase 2

```bash
Task: "T003 local-time tests in tests/unit/appointments/local-time.unit.spec.ts"
Task: "T004 entity metadata tests in tests/unit/appointments/entities/appointment.entity.unit.spec.ts"
Task: "T008 local-time in src/appointments/local-time.ts"   # after T003
Task: "T009 shared field builders in src/common/validation/fields.ts"
```

---

## Implementation Strategy

### MVP first

1. Phase 1 and Phase 2: the foundation, including the table and the time rules.
2. Phase 3 (US1), then Phase 4 (US2). Stop and validate: the family can add appointments and see the trip day by day.
3. Phases 5 to 7 (US3, US4, US5). The spec requires all five stories for delivery, so the MVP for 2026-12-15 is the whole feature.

### Incremental delivery

- Each story ends at a checkpoint with `npm run test:unit` green. It can be checked locally with the matching quickstart section.
- There is a single PR at the end (T048), because the feature is one issue (#4).
- The migration `CreateAppointments` must reach Neon by 2026-12-12 (plan, Open Items). When is the owner's call.

## Notes

- [P] tasks touch different files and depend on no unfinished task.
- Every test task cites the spec scenarios it covers. Every implementing task cites data-model.md `Appointment.<field>` or `Trip.<field>` for the constraints it enforces.
- The plan's Open Items stay open, as the owner's call:
  - the Principle VI wording;
  - validating the Docker Postgres against Neon;
  - when the migrations reach production.
- Do not read `.env`. Local runs use the Docker Postgres and explicit environment variables (CLAUDE.md and project memory).
