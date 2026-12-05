---
description: 'Task list for the Trips feature (issue #3)'
---

# Tasks: Trips

**Input**: Design documents from `specs/001-trips/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: required. CLAUDE.md asks for the tests written from the spec before the code, and Principle VIII for unit tests without a database.

- Every test task comes before the code it covers, and its tests must fail first.
- The test-app helper (T020) and the story phases add tests to existing spec files. A test that needs the code before it can compile, because it calls a method or DTO that does not exist yet, fails at compile time; that is the first failure.

**Organization**: tasks are grouped by user story. All four stories are P1 and required for delivery (spec), and they are implemented in the spec's order.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task belongs to (US1–US4)

## Path Conventions

A single NestJS project: `src/` and `tests/unit/` at the repository root, as in [plan.md](./plan.md#project-structure).

---

## Phase 1: Setup

**Purpose**: the empty module, so that later tasks have somewhere to register things.

- [x] T001 Create an empty `TripsModule` in src/trips/trips.module.ts and add it to the `imports` of src/app.module.ts

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: the shared refusal catalog, validation, session and time zone rules, and the `trips` table. Every story depends on them.

**⚠️ CRITICAL**: no story work starts before this phase is done.

### Tests first

- [x] T002 [P] Write tests in tests/unit/common/validation/validation-exception.factory.unit.spec.ts for `validationExceptionFactory`, following [contracts/errors.md](./contracts/errors.md) and research R7:
  - it turns a `ValidationError[]` into `VAL-001` (400), with every constraint message in one list, nested `children` included;
  - it maps the `whitelistValidation` constraint to "O campo {property} não é permitido.".
- [x] T003 [P] Write tests in tests/unit/common/exception-filters/http-exception.filter.unit.spec.ts for `AllExceptionsFilter`:
  - an exception that has an `id` keeps it;
  - an id-less 429 becomes `REQ-001`;
  - an id-less 404 becomes `REQ-002`;
  - any other id-less 4xx becomes `REQ-003`;
  - a non-HTTP error becomes `SRV-003` (500);
  - the status is kept, `message` is always a list, and no answer carries `id: "unknown"` ([contracts/errors.md](./contracts/errors.md)).
- [x] T004 [P] Write tests in tests/unit/auth/guards/auth-jwt.guard.unit.spec.ts for `AuthJwtGuard.handleRequest`:
  - it returns the user when there is one;
  - it throws `AUTH_ERRORS.INVALID_SESSION` (`AUTH-003`, 401) when the user is missing or `err`/`info` is set.
- [x] T005 [P] Write tests in tests/unit/common/validation/validators.unit.spec.ts for the custom decorators (research R2 and R5):
  - **`IsCalendarDate`**:
    - accepts `2026-12-17` and the leap day `2028-02-29`;
    - refuses `2027-02-29`, `2027-02-30`, `2026-12-17T10:00:00Z` and `17/12/2026`;
    - refuses years 1999 and 2100, and accepts 2000 and 2099. The format error and the year-window error carry different messages.
  - **`MaxCodePoints(100)`**:
    - accepts 100 code points, including a text whose emoji make its `.length` greater than 100;
    - refuses 101 code points.
  - **`IsSingleLine`**: refuses `\n`, `\r`, `U+2028` and `U+2029`.
- [x] T006 [P] Write tests in tests/unit/trips/time-zones.unit.spec.ts for `toBrazilTimeZone` (research R1, spec FR-007):
  - **The list**: it has exactly 16 names, and `Intl.DateTimeFormat` accepts each one and resolves it to the same spelling.
  - **Case**: `america/sao_paulo` and `AMERICA/MANAUS` return `America/Sao_Paulo` and `America/Manaus`.
  - **Refused** (`null`): `Brazil/East`, `Europe/Lisbon`, `-03:00`, `GMT-3`, `BRT`, `America/SaoPaulo`, `''` and a non-string.
- [x] T007 [P] Add a describe block to tests/unit/bootstrap.unit.spec.ts that checks the pipe and filter wiring of `configureApp()`. It uses a test-only controller with a small DTO that has a trimmed string field.
  - Surrounding whitespace is trimmed before the handler sees the value, which proves `transform: true`.
  - A missing field gives `400 VAL-001`, with the DTO's Portuguese message.
  - An extra field gives `400 VAL-001`, "O campo x não é permitido.".
  - An unknown route gives `404 REQ-002`.
  - Malformed JSON gives `400 REQ-003`.

### Implementation

- [x] T008 [P] Create `COMMON_ERRORS` in src/common/constants/common.errors.ts, and add `UNEXPECTED` (`SRV-003`, 500, "Erro interno no servidor.") to `SERVER_ERRORS` in src/common/constants/server.errors.ts, with the ids, statuses and messages of [contracts/errors.md](./contracts/errors.md):
  - `INVALID_FIELDS(messages)`, `VAL-001`, 400;
  - `TOO_MANY_REQUESTS`, `REQ-001`, 429;
  - `ROUTE_NOT_FOUND`, `REQ-002`, 404;
  - `BAD_REQUEST`, `REQ-003`, 400.
- [x] T009 [P] Create `TRIP_ERRORS` in src/trips/constants/trips.errors.ts with `NOT_FOUND` (`TRIP-001`, 404) and `END_BEFORE_START` (`TRIP-002`, 400), with the messages of [contracts/errors.md](./contracts/errors.md).
- [x] T010 Implement `validationExceptionFactory` in src/common/validation/validation-exception.factory.ts so that T002 passes (depends on T008).
- [x] T011 Add the id fallback to `AllExceptionsFilter` in src/common/exception-filters/http-exception.filter.ts so that T003 passes. It keeps logging the original error (depends on T008).
- [x] T012 Rename `AUTH_ERRORS.MISSING_SUBJECT` to `INVALID_SESSION` in src/auth/constants/auth.errors.ts, keeping the same id and message, and update src/auth/strategies/auth-jwt.strategy.ts. Override `handleRequest` in src/auth/guards/auth-jwt.guard.ts so that T004 passes.
- [x] T013 Set the global `ValidationPipe` in src/bootstrap.ts to `{ whitelist: true, forbidNonWhitelisted: true, transform: true, exceptionFactory: validationExceptionFactory }` so that T007 passes (depends on T010 and T011). The existing tests in tests/unit/bootstrap.unit.spec.ts and tests/unit/auth/ must still pass.
- [x] T014 [P] Implement `IsCalendarDate`, `MaxCodePoints` and `IsSingleLine` in src/common/validation/validators.ts so that T005 passes. Each takes its Portuguese message through `ValidationOptions`.
- [x] T015 [P] Create src/trips/constants/brazil-time-zones.ts and src/trips/time-zones.ts so that T006 passes.
  - **brazil-time-zones.ts**: the 16 names of research R1, with a header that records the IANA release (2025b), the source (`zone1970.tab`, `BR` rows) and why the list is closed.
  - **time-zones.ts**: `toBrazilTimeZone(value)`, which looks the name up in a lower-case `Map` and returns its IANA spelling, or `null`.
- [x] T016 Create the `Trip` entity in src/trips/entities/trip.entity.ts with the columns, types and defaults of data-model.md for `Trip.id`, `Trip.name`, `Trip.destination`, `Trip.startDate`, `Trip.endDate`, `Trip.timeZone`, `Trip.createdAt` and `Trip.updatedAt`.
  - Type `startDate` and `endDate` as `string` (research R2).
  - Add the named check `@Check('CHK_trips_end_not_before_start', '"endDate" >= "startDate"')`.
  - Register the entity with `TypeOrmModule.forFeature` in src/trips/trips.module.ts, and add it to the `entities` list in src/database/data-source.ts.
- [x] T017 Generate the migration with `npm run migration generate CreateTrips` against the local Postgres (`docker compose up -d`), into src/database/migrations/, then format it with Prettier.
  - Review the SQL against data-model.md: the table `trips`, `date` and `varchar(100)`/`varchar(64)` columns, `timestamptz` defaults and the named check.
  - Run `migration:run`, `migration:revert` and `migration:run` again on the local database.
  - Check that a second `migration generate` finds no changes (depends on T016).
- [x] T018 [P] Create `TripResponseDto` in src/trips/dto/trip-response.dto.ts with the fields of the `Trip` object in [contracts/trips-api.md](./contracts/trips-api.md), Swagger `@ApiProperty` examples, and a constructor that maps a `Trip` entity (depends on T016).
- [x] T019 Create `TripsService` in src/trips/services/trips.service.ts, injecting `Repository<Trip>`, and `TripsController` in src/trips/controllers/trips.controller.ts, and register both in src/trips/trips.module.ts.
  - **Controller**: `@Controller('trips')`, `@UseGuards(AuthJwtGuard)`, `@ApiTags('Trips')` and `@ApiBearerAuth()`, with no routes yet (depends on T016).
- [x] T020 Create the test-app helper in tests/unit/trips/helpers/trips-test-app.ts (depends on T012, T013 and T019).
  - **What it builds**: a Nest app with `configureApp()`, the real `TripsController`, `AuthJwtGuard`, `AuthJwtStrategy` with a test `JWT_SECRET`, and a mocked `TripsService`.
  - **Token helpers**: a valid token, an expired one, one signed with another secret, and one without a `sub`.
  - It is not a test file: jest only runs `*.unit.spec.ts`.

**Checkpoint**: T002–T007 pass, `npm run test:unit` is green, and the `trips` table exists locally.

---

## Phase 3: User Story 1 - Register a trip (Priority: P1) 🎯 MVP

**Goal**: a logged-in family member registers a trip, with every refusal from the catalog.

**Independent Test**: `POST /trips` with valid details returns 201 with the trip. Every invalid input returns the right catalog refusal and saves nothing.

### Tests for User Story 1 (write first, see them fail)

- [x] T021 [P] [US1] Write `create` tests in tests/unit/trips/services/trips.service.unit.spec.ts, with a mocked `Repository<Trip>`:
  - valid input is saved and returned (scenario 1);
  - a same-day trip is saved (scenario 2);
  - `endDate < startDate` throws `TRIP-002` without calling `save` (scenario 3).
- [x] T022 [P] [US1] Write `POST /trips` tests in tests/unit/trips/controllers/trips.controller.unit.spec.ts with the T020 helper, covering spec User Story 1 scenarios 1–10:
  - **Success**:
    - 201 with the Salvador trip in `America/Bahia` (scenario 1), and with a same-day trip (scenario 2);
    - name and destination arrive at the service trimmed;
    - `america/sao_paulo` arrives as `America/Sao_Paulo` (scenario 5), and `AMERICA/MANAUS` as `America/Manaus`.
  - **Session** (scenario 10): a missing, malformed, expired or wrongly signed token, or one without a `sub`, gives `401 AUTH-003`, and the service is not called.
  - **`400 VAL-001`, one Portuguese message per problem** (messages in data-model.md), and the service is not called:
    - each of the five fields missing, `null`, `""` or only whitespace (scenario 7);
    - name or destination over 100 code points, or with a line break;
    - a date that does not exist, a wrong format, or a year outside 2000–2099 (scenario 9);
    - a time zone in `BRT`, `GMT-3`, `-03:00`, `America/SaoPaulo` or `Europe/Lisbon` (scenario 4), or `Brazil/East` (scenario 6);
    - an extra `cidade` field;
    - no name together with an invalid time zone gives both messages in one refusal (scenario 8).
  - **Service refusal**: a `TRIP-002` thrown by the service reaches the client as is (scenario 3).

### Implementation for User Story 1

- [x] T023 [US1] Create `CreateTripDto` in src/trips/dto/create-trip.dto.ts with the rules and Portuguese messages of data-model.md for `Trip.name`, `Trip.destination`, `Trip.startDate`, `Trip.endDate` and `Trip.timeZone`. All five are required.
  - **Name and destination**: trimmed with `@Transform`, then `IsString`, `IsNotEmpty`, `MaxCodePoints(100)` and `IsSingleLine`.
  - **Dates**: `IsCalendarDate`.
  - **Time zone**: `@Transform` with `toBrazilTimeZone`, keeping the raw value when it is not found, so that the validator refuses it with the right message.
  - **Docs**: Swagger `@ApiProperty` on every field.
- [x] T024 [US1] Implement `TripsService.create(dto)` in src/trips/services/trips.service.ts: `TRIP-002` when `endDate < startDate`, otherwise `save` and return the entity, so that T021 passes.
- [x] T025 [US1] Add `POST /trips` (201) to src/trips/controllers/trips.controller.ts, returning `TripResponseDto`, with Swagger `@ApiOperation`, `@ApiCreatedResponse`, and responses for 400 and 401 ([contracts/trips-api.md](./contracts/trips-api.md)), so that T022 passes.

**Checkpoint**: trips can be registered. Every refusal of User Story 1 comes from the catalog.

---

## Phase 4: User Story 2 - See the family's trips (Priority: P1)

**Goal**: list every trip in a deterministic order and open one by its id.

**Independent Test**: with trips registered, `GET /trips` returns them in the spec's order and `GET /trips/:id` returns one. An unknown or malformed id gives `404 TRIP-001`.

### Tests for User Story 2 (write first, see them fail)

- [x] T026 [P] [US2] Add tests to tests/unit/trips/services/trips.service.unit.spec.ts:
  - **`compareTrips`**:
    - orders by start date (scenario 1);
    - then by end date;
    - then by name in pt-BR, ignoring case and accents: "Ávila" before "Zurique", and "avião" < "Ávila" < "Óbidos" < "porto" (scenario 2);
    - then by `createdAt` (scenario 3).
  - **`findAll`**: returns the repository rows sorted, and `[]` when there are none (scenario 5).
  - **`findOne`**:
    - returns the trip;
    - an unknown id throws `TRIP-001`;
    - a malformed id throws `TRIP-001` without querying the repository (scenario 7).
- [x] T027 [P] [US2] Add `GET /trips` and `GET /trips/:id` tests to tests/unit/trips/controllers/trips.controller.unit.spec.ts:
  - 200 with the array in the order the service returns, and `[]`;
  - a token with another `sub` gets the same list: nothing is filtered by who registered the trip (scenario 4);
  - 200 with one trip, including `timeZone` (scenario 6, FR-015);
  - `404 TRIP-001` passed through from the service;
  - `401 AUTH-003` without a token.

### Implementation for User Story 2

- [x] T028 [US2] Implement and export `compareTrips(a, b)` in src/trips/services/trips.service.ts, with the order of data-model.md for `Trip.startDate`, `Trip.endDate`, `Trip.name` (`Intl.Collator('pt-BR', { sensitivity: 'base' })`) and `Trip.createdAt`.
  - **`findAll()`**: loads every trip and sorts it with `compareTrips`.
  - **`findOne(id)`**: `TRIP-001` when `isUUID(id)` fails or no row is found.

  T026 must pass.

- [x] T029 [US2] Add `GET /trips` and `GET /trips/:id` to src/trips/controllers/trips.controller.ts, returning `TripResponseDto`, with the `:id` param as a plain string (research R8). Document both in Swagger, with responses for 401 and 404. T027 must pass.

**Checkpoint**: User Stories 1 and 2 work together. The app can register trips and show them.

---

## Phase 5: User Story 3 - Correct a trip (Priority: P1)

**Goal**: change any subset of a trip's details, with the edit rules of the spec.

**Independent Test**: `PATCH /trips/:id` with one field changes only that field. `{}` or the same values change nothing, not even `updatedAt`. Invalid input refuses the edit without touching the trip.

### Tests for User Story 3 (write first, see them fail)

- [x] T030 [P] [US3] Add `update` tests to tests/unit/trips/services/trips.service.unit.spec.ts:
  - **Partial edits**: only the sent fields change, and `repository.update` receives only the columns that differ (scenario 1).
  - **No change**: `{}` or the saved values call no `update` and return the trip as it is (scenario 5).
  - **`TRIP-002`**: moving the start past the saved end throws it before any write (scenario 2).
  - **`TRIP-001`**: an unknown id or a malformed one throws it (scenario 7).
  - **The race**: a `QueryFailedError` with code `23514` and constraint `CHK_trips_end_not_before_start` becomes `TRIP-002`. Any other `QueryFailedError` is rethrown.
- [x] T031 [P] [US3] Add `PATCH /trips/:id` tests to tests/unit/trips/controllers/trips.controller.unit.spec.ts:
  - **Success**: 200 with the edited trip, and a time zone sent as `america/recife` arrives at the service as `America/Recife`; 200 for `{}`.
  - **`400 VAL-001`**:
    - `name` sent as `null`, `""` or `"   "` gives "Informe o nome da viagem." (scenario 4);
    - an invalid time zone (scenario 3);
    - an unknown field;
    - an invalid body on an unknown id, without the service being called (FR-014 order).
  - **Any family member**: a token with another `sub` edits the same trip (scenario 6).
  - **Service refusals**: `404 TRIP-001` (scenario 7) and `400 TRIP-002` (scenario 2) are passed through.
  - **Session**: `401 AUTH-003`.

### Implementation for User Story 3

- [x] T032 [US3] Create `UpdateTripDto` in src/trips/dto/update-trip.dto.ts with the rules of data-model.md for `Trip.name`, `Trip.destination`, `Trip.startDate`, `Trip.endDate` and `Trip.timeZone`.
  - Each field is optional only when absent: `@ValidateIf((_, value) => value !== undefined)` instead of `@IsOptional()`, so that `null`, `""` and whitespace are refused as missing (research R6, data-model.md "Edits").
  - Same transforms and Swagger docs as `CreateTripDto`, without making any field required.
- [x] T033 [US3] Implement `TripsService.update(id, dto)` in src/trips/services/trips.service.ts:
  1. load the trip with `findOne`;
  2. merge the sent fields and check `endDate >= startDate` (`TRIP-002`);
  3. compute the changed columns: if there are none, return the trip;
  4. otherwise `repository.update({ id }, changes)` and reload. `Trip.updatedAt` (data-model.md) moves only here.
  5. map the `CHK_trips_end_not_before_start` violation to `TRIP-002` (research R3).

  T030 must pass.

- [x] T034 [US3] Add `PATCH /trips/:id` to src/trips/controllers/trips.controller.ts, returning `TripResponseDto`, with Swagger responses for 400, 401 and 404, so that T031 passes.

**Checkpoint**: trips can be corrected in place, which the trip needs once appointments exist (#4).

---

## Phase 6: User Story 4 - Delete a trip (Priority: P1)

**Goal**: delete a trip for good.

**Independent Test**: `DELETE /trips/:id` returns 204. After it, the trip is gone from the list, and opening or deleting it again gives `404 TRIP-001`.

### Tests for User Story 4 (write first, see them fail)

- [x] T035 [P] [US4] Add `remove` tests to tests/unit/trips/services/trips.service.unit.spec.ts:
  - `repository.delete` affecting one row resolves (scenario 1);
  - affecting no row throws `TRIP-001` (scenario 3);
  - a malformed id throws `TRIP-001` without calling the repository.
- [x] T036 [P] [US4] Add `DELETE /trips/:id` tests to tests/unit/trips/controllers/trips.controller.unit.spec.ts: 204 with an empty body, `404 TRIP-001` passed through, and `401 AUTH-003`.

### Implementation for User Story 4

- [x] T037 [US4] Implement `TripsService.remove(id)` in src/trips/services/trips.service.ts: `TRIP-001` for a malformed id or when no row is affected, so that T035 passes. FR-011's cascade to appointments arrives with #4 (data-model.md "Relationships").
- [x] T038 [US4] Add `DELETE /trips/:id` (204) to src/trips/controllers/trips.controller.ts, with Swagger responses for 401 and 404, so that T036 passes.

**Checkpoint**: all four stories work, and the feature is complete for delivery.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T039 [P] Update CLAUDE.md:
  - **Errors**: allow catalog functions for refusals whose messages vary (`COMMON_ERRORS.INVALID_FIELDS`, `VAL-001`), list the prefixes `VAL`, `REQ` and `TRIP`, and say that `AllExceptionsFilter` gives a catalog id to errors that have none.
  - **Trips time zones**: trips take only Brazil's IANA zones, from src/trips/constants/brazil-time-zones.ts.
  - **Validation pitfall**: the global pipe runs with `transform: true`, so handlers receive the transformed DTO.
- [x] T040 [P] Update README.md: a "Trips" section with the five endpoints, the bearer token and a link to `specs/001-trips/contracts/trips-api.md`, and the error body with its `error.id`.
- [x] T041 Run the package.json scripts `typecheck`, `lint:check`, `format:check`, `test:unit`, `test:hooks`, `test:scripts` and `build` from the repository root. All must pass.
- [x] T042 Run [quickstart.md](./quickstart.md) against the local Docker Postgres:
  - the migration and its constraint;
  - every scenario of sections 4 and 5;
  - then delete the test rows.

  Local only: nothing runs against production. The plan's open item, validating Docker against Neon, stays open.

- [x] T043 Have the `reviewer` subagent compare the diff with specs/001-trips/spec.md and CLAUDE.md. Fix what it reports, rerun T041, and show its report.
- [x] T044 Commit on `feat/3-trips` with a message ending in `(#3)` and at most 72 characters in total, push, open the PR in English with `Closes #3`, and move the issue #3 card to "Em revisão".

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: needs T001. It blocks every story.
- **User Story 1 (Phase 3)**: needs Phase 2.
- **User Stories 2–4 (Phases 4–6)**: need Phase 2.
  - They need nothing from User Story 1 to be tested: the repository and service are mocked.
  - They do edit the same files (`trips.service.ts`, `trips.controller.ts` and their two spec files), so they run one after the other, in the spec's order.
- **Polish (Phase 7)**: needs every story.

### Within Phase 2

- T008 → T010 → T013, and T008 → T011.
- T016 → T017, T018 and T019. T012, T013 and T019 → T020.
- Each test task (T002–T007) comes before the implementation it covers: T010, T011, T012, T013, T014 and T015.

### Within each story

The tests (both [P]) come first and must fail. Then the DTO (US1, US3), then the service method, then the route.

## Parallel Opportunities

- **Phase 2 tests**: T002, T003, T004, T005, T006 and T007 are all in different files.
- **Phase 2 implementation**: T008, T009, T014 and T015 are independent. T018 can run alongside T017.
- **Each story**: its service test and its HTTP test (T021/T022, T026/T027, T030/T031, T035/T036).
- **Polish**: T039 and T040.

## Parallel Example: User Story 1

```bash
# Write both test files of User Story 1 together, then watch them fail:
Task: "T021 create tests in tests/unit/trips/services/trips.service.unit.spec.ts"
Task: "T022 POST /trips tests in tests/unit/trips/controllers/trips.controller.unit.spec.ts"
```

## Parallel Example: Phase 2

```bash
Task: "T005 validator tests in tests/unit/common/validation/validators.unit.spec.ts"
Task: "T006 time zone tests in tests/unit/trips/time-zones.unit.spec.ts"
Task: "T014 validators in src/common/validation/validators.ts"   # after T005
Task: "T015 Brazil time zones in src/trips/constants/brazil-time-zones.ts and src/trips/time-zones.ts"   # after T006
```

---

## Implementation Strategy

### MVP first

1. Phase 1 and Phase 2: the foundation, including the app-wide refusal catalog.
2. Phase 3 (US1), then Phase 4 (US2). Stop and validate: the family can register and see trips.
3. Phase 5 (US3) and Phase 6 (US4). The spec requires all four stories for delivery, so the MVP for 2026-12-15 is the whole feature.

### Incremental delivery

- Each story ends at a checkpoint with `npm run test:unit` green. It can be checked locally with the matching quickstart section.
- There is a single PR at the end (T044), because the feature is one issue (#3).

## Notes

- [P] tasks touch different files and depend on no unfinished task.
- Every test task cites the spec scenarios it covers. Every implementing task cites data-model.md `Trip.<field>` for the constraints it enforces.
- Do not read `.env`. Local runs use the Docker Postgres and explicit environment variables (CLAUDE.md and project memory).
