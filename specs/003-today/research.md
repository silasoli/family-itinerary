# Research: Today Screen

Phase 0 of the plan for [spec.md](./spec.md). Each decision was checked against the code on `main` after the appointments feature: NestJS 11, TypeORM 0.3.31, pg 8.23.1, class-validator 0.14.4, and Node 22.23.2 with ICU 78.2 and tzdata 2026a. The spec left no `NEEDS CLARIFICATION`, so this phase settles how to build it.

## R1. One clock reading, behind an injectable `Clock`

**Decision**:

- A provider `Clock`, with one method `now(): Date`, returns `new Date()`. `TodayService` calls it once per request. Every trip's date and current time come from that one `Date` (FR-003).
- **Local clock**: a new export of `local-time.ts`, `localAt(moment, zone)`, gives the clock at the destination as `YYYY-MM-DDTHH:MM`. It reuses the module's cached `Intl.DateTimeFormat` per zone.
  - The formatter shows hours and minutes and drops the seconds, so the reading is cut to the minute, never rounded up.
  - The date is the first ten characters of that text.
- **Tests**: they provide `Clock` with a fixed `Date`. The suites that cover time set `process.env.TZ` to a zone far from UTC, such as `Pacific/Kiritimati` (UTC+14), and restore it afterwards. Nothing in the code reads the process's zone, and these tests prove it (SC-002).

**Rationale**:

- Principle VIII requires day boundaries across zones to be tested, and SC-003 checks 23:59 and 00:00 in 16 zones. Only a replaceable clock makes those tests exact.
- A single reading keeps a request that arrives at 23:59:59 from picking the trip with one date and computing "today" with the next.
- `localAt` is the inverse of `toMoments`, which already exists. Keeping both in `local-time.ts` keeps one source of zone rules: `Intl`, never Postgres or the process's zone.

**Alternatives considered**:

- **`jest.useFakeTimers().setSystemTime()`**: rejected. Fake timers also stop the timers that supertest and Nest use, so HTTP tests would hang or need a list of timers left real.
- **Passing `now` as a parameter from the controller**: rejected. The controller would read the clock, and the service tests would have to fake the controller's job.
- **`now()` from Postgres**: rejected. It costs a round trip, and the database's clock is not the API's, which FR-003 names.

## R2. Choosing the trip

**Decision**: a pure function in `src/today/today.ts`, given the trips, the appointments of the candidate trips, and the reading of R1.

1. Each trip reads the moment in its own zone, or takes the preview moment as is (R6). Its date classifies it:
   - in progress: `startDate <= date <= endDate`;
   - yet to start: `date < startDate`;
   - ended otherwise.
2. Among trips in progress, sorted by `compareTrips` (the trip list's order), the first that has a next appointment (R3) comes back. If none has one, the last of them comes back.
3. Otherwise, among trips yet to start, the first by `compareTrips` comes back.
4. Otherwise, no trip.

**Queries**: every trip is loaded (`find()`, tens of rows). Appointments are loaded only for the trips the rules may return: every trip in progress, or else the first trip yet to start. Under FR-013 that is one trip, or two on a day of change; more only with trips that overlapped before this feature. That is one query for trips and one for each trip loaded, through `AppointmentsService.findByTrip`.

**Rationale**:

- The rules are the spec's FR-004, written once and testable without a database.
- A family has tens of trips, so filtering them in memory is simpler than one query per rule, and the dates compare as `YYYY-MM-DD` text, which is exact.
- "The first that still has something left to start, else the last" covers the day of change (User Story 4), with the trip that ends first in the list order. It also covers two trips in different zones around midnight, and trips that overlapped before this feature, with one rule.

**Alternatives considered**:

- **SQL that classifies trips by date**: rejected. "Today" differs per trip zone, so the query would need each zone's date, which only `Intl` computes (R1).
- **Loading every appointment of every trip**: rejected. Only the trips in progress, or the first yet to start, can be chosen, and a family keeps years of trips.

## R3. Today's list and the next appointment

**Decision**:

- **Today's list**: a new export of `itinerary.ts`, `appointmentsOn(appointments, date)`. It reuses `covers` and `compareAppointments`, the same rules `buildDays` follows, so the list equals the trip view's day (FR-006).
- **Next appointment**: the first appointment, in `compareAppointments` order, whose `joinLocal(startDate, startTime)` is not before the current time, compared as `YYYY-MM-DDTHH:MM` text (FR-007).
- **When the next falls on today**, the same appointment object appears in both places, serialized twice.

**Rationale**:

- One definition of "the appointments of a day" keeps Today and the trip view from drifting apart.
- The text comparison is the spec's clarification, and it matches how feature #4 compares appointment times (CLAUDE.md).

**Alternatives considered**:

- **Calling `buildDays` and taking one day**: rejected. It builds every day of a trip to keep one.
- **An `ORDER BY ... LIMIT 1` query for the next appointment**: rejected. The order includes the title in pt-BR collation, which the database may sort differently (feature #4, research R7).

## R4. One trip at a time, without a migration

**Decision**: the rule is a pure predicate, `datesConflict(a, b)` in `src/trips/trip-dates.ts`, checked in `TripsService` under a lock (R5).

- With `a` starting no later than `b`, two trips conflict when `a.startDate === b.startDate`, or when `a.endDate > b.startDate`. This is exactly "share at most the day of change, and never start on the same day" (FR-013).
- **On create**: after `TRIP-002`, load the trips with `startDate <= endDate` and `endDate >= startDate` of the new one (a superset of the conflicts), and refuse with `TRIP-005` if any conflicts.
- **On edit**: only when the start or the end date changes, the same query on the new dates, excluding the trip itself, after `TRIP-004`.

**Rationale**:

- The spec expects no schema change, and from 2026-12-13 no migration runs (Principle III).
- The predicate is a few lines and can be tested on every boundary: one shared day, two days, the same start, one-day trips.

**Alternatives considered**:

- **An exclusion constraint**: `EXCLUDE USING gist (daterange("startDate", GREATEST("endDate", "startDate" + 1), '[)') WITH &&)`. It matches the rule exactly, and Postgres would enforce it even for writes outside the API. Rejected for now:
  - it needs a migration before 2026-12-13;
  - it fails on any overlap already in the database, against the spec's "trips registered before this feature are not checked";
  - it would need a new mapping from the `23P01` error to `TRIP-005`.
  - It is a candidate for after the trip.
- **No locking, check then insert**: rejected. Two family members registering overlapping trips at the same moment would both pass the check (scenario 10 of User Story 3).

## R5. One advisory lock for itinerary writes

**Decision**: every transaction that registers or edits a trip, or adds or edits an appointment, first takes `pg_advisory_xact_lock(ITINERARY_WRITE_LOCK)`, with one fixed key, through a helper `lockItineraryWrites(manager)` in `src/common/database/itinerary-lock.ts`.

- **Order**: the advisory lock always comes before any row lock. The row locks of feature #4 stay as they are: `FOR SHARE` on the trip for appointment writes, and `FOR UPDATE` for trip edits.
- **Trip create** runs in a transaction for the first time, to hold the lock until the insert commits.
- **Deletes do not take it**. Deleting a trip or an appointment cannot create an overlap or a crossing. A trip delete still waits on the row locks of feature #4.
- **Released at commit or rollback**, with nothing to clean up.

**Rationale**:

- The two new rules (R4 and R7) compare a write with rows of other trips, which no row lock covers: a new trip has no row to lock yet, and two appointments of two trips lock two different trip rows.
- One transaction-scoped lock serializes these writes. Under `READ COMMITTED`, each one then reads what the previous one committed, as R6 of feature #4 argued for row locks.
- A family writes a few times a minute at most, so serializing every itinerary write costs nothing noticeable.
- Taking the advisory lock first everywhere makes a lock cycle impossible.
  - Without that order, an appointment write holding `FOR SHARE` and waiting for the advisory lock would deadlock with a trip edit holding the advisory lock and waiting for `FOR UPDATE`.
- **Neon**: the pooled connection runs PgBouncer in transaction mode. Transaction-scoped advisory locks work there. Session-scoped ones (`pg_advisory_lock`) would not, and are not used.

**Alternatives considered**:

- **Locking the neighboring trips' rows `FOR UPDATE`**: rejected. Neighbors are found by a query that a concurrent create can change, and `FOR UPDATE` on each neighbor would make appointment writes in the same trip block each other.
- **`SERIALIZABLE` isolation**: rejected, as in feature #4: it needs retry loops.
- **One advisory key per trip**: rejected. The conflicts are between different trips, so a per-trip key would not serialize them.

## R6. The preview moment

**Decision**:

- **Parameter**: `GET /today?at=…`, an optional query parameter, declared in a `TodayQueryDto`. The global `ValidationPipe` then validates it and refuses any other query parameter with `VAL-001` ("O campo dia não é permitido.").
- **Accepted values**: `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM`, with years from 2000 to 2099, checked by a new validator, `IsPreviewMoment`. It is built on the existing `calendarYear` and `isLocalDateTime` of `validators.ts`.
  - Messages: "Data inválida. Use AAAA-MM-DD ou AAAA-MM-DDTHH:MM." for the format, and "A data deve estar entre 2000 e 2099." for the year.
- **Normalization**: a date alone becomes `T00:00`, after validation, in `TodayService`.
- **Blank**: blank or whitespace becomes `undefined` (a `BlankAsAbsent` transform) and is not validated, so Today answers for now (FR-012).
- **Repeated**: `?at=a&at=b` reaches the DTO as `b`, because `hpp` keeps the last value (bootstrap). Found during implementation: under Express 5, `req.query` is parsed again at each read, so `hpp`'s change was lost and a repeated parameter arrived as an array. `configureApp()` now pins one parsed copy of `req.query` before `hpp`.
- **Meaning**: when present, the moment replaces `localAt(now, zone)` for every trip. The same clock time is read in each trip's zone (R2, step 1).

**Rationale**:

- A query DTO is what makes the constitution's "unknown fields are rejected" true for Today. Without one, Nest never runs the pipe on the query string.
- Treating the moment as a clock time, not an instant, matches how every appointment time is stored and compared. It needs no zone of its own.

**Alternatives considered**:

- **Two parameters, `date` and `time`**: rejected. That is two fields to validate together for a single moment.
- **An instant with an offset**: rejected. It would bring back the sender's zone, which the spec rules out.

## R7. Appointments of different trips never cross

**Decision**: a pure function, `crossingRefusal`, in `src/appointments/crossing.ts`, compares appointments as moment intervals. Its query lives in `AppointmentsService.findNeighborAppointments(tripId, startDate, endDate, manager)`.

- **Moments**: each start and end becomes `toMoments(local, zone)[0]`, in its own trip's zone (R1 of feature #4). A time the clocks skip is refused earlier (`APPT-004`, `TRIP-003`).
- **Overlap**: two intervals cross when `aStart < bEnd` and `bStart < aEnd`. An end equal to a start does not cross.
- **Neighbors**: the other trips with `startDate <= nextDay(endDate)` and `endDate >= previousDay(startDate)` of the trip, and their appointments, each with its trip's `timeZone`.
  - Brazil's zones are at most 3 hours apart, so one day on each side covers every possible crossing. Usually there are none, or one, or two neighbors.
- **Appointment add or edit** (`APPT-005`): after `APPT-003`, the appointment as it would be after the write is compared with the neighbors' appointments.
- **Trip zone change** (`TRIP-006`): after `TRIP-005`, every appointment of the trip, read in the new zone, is compared with the neighbors' appointments.
  - A change of dates alone moves no appointment, so it cannot create a crossing, and is not checked.
- **Concurrency**: under the advisory lock of R5, each of these writes sees the other's commit.

**Rationale**:

- Consecutive trips may be in different zones, so clock texts of two trips are not comparable. Moments are, and `toMoments` already gives them.
- Pure functions keep the rule testable on its boundaries: touching ends, different zones, and the Noronha case of User Story 4, scenario 7.

**Alternatives considered**:

- **Checking only the day of change**: rejected. Two trips in different zones can overlap in time near midnight without sharing a date (the spec's edge cases).
- **A database constraint over moments**: rejected. Postgres would need the zone rules, which may differ from Node's on Neon (feature #4, research R1), and a migration.

## R8. The `today` module and the answer

**Decision**:

- **Module**: a new `src/today/` module with `TodayController` (`GET /today`, guarded by `AuthJwtGuard`), `TodayService`, the pure `today.ts`, `TodayQueryDto` and `TodayResponseDto`.
- **Imports**: `TypeOrmModule.forFeature([Trip])` and `AppointmentsModule`, for `findByTrip`. The `Clock` provider lives in `src/common/clock.ts` and is provided by `TodayModule`.
- **Answer**: always `200`, with every field present (contract in [contracts/today-api.md](./contracts/today-api.md)):
  - `status`: one of three codes, `in_progress`, `upcoming` or `none`, which the app shows in Portuguese, as it does with appointment types;
  - `trip`: the trip as `TripResponseDto` returns it, or `null`;
  - `date` and `now`: or `null`;
  - `appointments`: always an array;
  - `nextAppointment`: an `AppointmentResponseDto`, or `null`.

**Rationale**:

- Today is its own resource, with no id in its path. A module of its own keeps `TripsModule` and `AppointmentsModule` as they are, and the dependency goes one way: `today` reads the other two.
- English codes for the status follow the appointment types, which the app already translates.

**Alternatives considered**:

- **`GET /trips/today`**: rejected. It would collide with `GET /trips/:id`, whose service answers a malformed id with `TRIP-001`.
- **`204` with no body when there is no trip**: rejected by the spec's clarification. Every answer has the same parts.

## R9. Tests without a database

**Decision**:

- **Pure functions**, exercised on every scenario's data:
  - `today.ts`: classification, choice of the trip, today's list and the next appointment;
  - `trip-dates.ts`: `datesConflict`;
  - `crossing.ts`: `crossingRefusal`;
  - `local-time.ts`: `localAt`, at 23:59 and 00:00 in each of the 16 zones;
  - `itinerary.ts`: `appointmentsOn`.
- **Services** with the mocked `DataSource` and `EntityManager` of feature #4, extended with `query`:
  - `TodayService`: one `Clock` call per request, the preview moment, which trips' appointments are loaded;
  - `TripsService`: the advisory lock first, `TRIP-005` on create and on date edits, `TRIP-006` on zone edits, and the order of refusals;
  - `AppointmentsService`: the advisory lock first, `APPT-005` after `APPT-003`.
- **HTTP tests**, with the real controller, guard, strategy and `configureApp`, and the services mocked:
  - `GET /today`: `AUTH-003`, an invalid `at`, an unknown parameter, a blank `at`, and the answer's shape for each status;
  - the new refusals on the trip and appointment endpoints.
- **Server zone**: the Today and `local-time` suites run with `process.env.TZ` set far from UTC (R1).
- **Locks and the queries' SQL** are checked by hand against the Docker Postgres, with two `psql` sessions ([quickstart.md](./quickstart.md)).

**Rationale**:

- Unit tests must not need a database (Principle VIII), so the rules live in pure functions and the services are tested on the calls they make.
- FR-010 and User Story 1, scenario 11, hold by design (Principle VII): no state is kept between requests. They are not unit tested.

## R10. No migration

**Decision**: the feature changes no table, column, index or constraint.

- `npm run migration generate` must still find nothing to change.
- Today reads trips and appointments. R4 and R7 check rules in code, under R5's lock.

**Rationale**:

- The spec's assumption is that no schema change is needed, and from 2026-12-13 no migration runs against production (Principle III).
- An exclusion constraint for R4 remains possible after the trip (R4, alternatives).
