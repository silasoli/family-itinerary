# Research: Appointments by Day

Phase 0 of the plan for [spec.md](./spec.md). Each decision was checked against the code on `main` after the trips feature (NestJS 11, TypeORM 0.3.31, pg 8.23.1, class-validator 0.14.4 with validator 13.15.35, Node 22.23.2 with ICU 78.2 and tzdata 2026a).

## R1. Appointment times are clock times, stored as a date and a time

**Decision**:

- **What is stored**: each end of an appointment is the clock time at the destination, as the family typed it. It is stored in two columns: a `date` and a `time(0)`. So an appointment has `startDate`, `startTime`, `endDate` and `endTime`, and no instant.
- **What the API exchanges**: one string per end, `start` and `end`, in the `YYYY-MM-DDTHH:MM` format. It is built from the two columns and split back into them.
- **How a moment is obtained**: only when one is needed (the daylight saving checks of R2, and the "Today" screen of #5), from the clock time and the trip's current time zone.
- **Database guarantee**: a named check, `CHK_appointments_end_after_start`, on `("endDate" + "endTime") > ("startDate" + "startTime")`. In Postgres, a `date` plus a `time` is a `timestamp` without zone, so the check compares clock times.

**Rationale**:

- **The clarification of 2026-12-05 made the clock time the truth**:
  - a change of the trip's time zone keeps every appointment's date and clock time;
  - with clock times stored, that change writes nothing but the trip's `timeZone`.
  - With instants stored, every appointment of the trip would have to be rewritten, inside the same transaction, with time zone rules computed somewhere.
- **One source of time zone rules**:
  - only Node's ICU data is used (R2);
  - Postgres's own time zone data, which may be of another release on Neon, is never involved.
- **`date` and `time` come back as text**:
  - TypeORM 0.3.31 hydrates `date` with `mixedDateToDateString` and `time` with `mixedTimeToString`, which returns a string as it is. `pg` parses `time` as a string.
  - So no zone, neither the server's nor the developer machine's, touches the values. It is the same reason the trips feature uses `date` (its research R2).
- **Comparing clock times is comparing moments**:
  - A time skipped by a daylight saving change is refused (R2).
  - A time that happens twice is read as the first of the two.
  - With both rules, turning a clock time into a moment is strictly increasing, so two clock times compare like their moments.
  - FR-009 ("end strictly after start, as moments") and the order of FR-013 can therefore compare the `YYYY-MM-DDTHH:MM` strings, which have a fixed width.

**Alternatives considered**:

- **`timestamptz` instants, rewritten when the zone changes**: rejected.
  - It writes every appointment of the trip on a zone change, and needs zone rules at write time, in Postgres or in Node.
  - Every read would have to convert each instant back to the trip's zone.
- **One `timestamp` column (without zone)**: rejected.
  - TypeORM hydrates it with `normalizeHydratedDate`, which turns the string into a `Date` in the process's zone.
  - On a machine in `America/Sao_Paulo`, a 2018 time skipped by daylight saving there would come back shifted by an hour.
- **A global `pg` type parser for `timestamp`**: rejected. It is a process-wide side effect, and TypeORM still turns a string into a `Date`.
- **One `varchar(16)` column**: rejected. The database would no longer check that the date and the time exist.

**Constitution**: Principle VI says "Instants are stored as `timestamptz`". Appointment times are not instants: per the spec, they are the clock at the destination, read in the trip's zone. That is how the trips feature stores calendar dates (`date`, not `timestamptz`). The instants the API does store, `createdAt` and `updatedAt`, stay `timestamptz`. The plan's Open Items suggest a PATCH amendment that writes this reading into Principle VI.

## R2. Daylight saving: times that do not exist, or happen twice

**Decision**: a pure module, `local-time.ts`, turns a clock time in a zone into its moments with `Intl.DateTimeFormat`.

- **How**: for a clock time `L` in zone `Z`:
  1. read `L` as if it were UTC, giving `t0`;
  2. take `Z`'s offset 12 hours before `t0` and 12 hours after it;
  3. keep each candidate `t0 − offset` that `Z` formats back to `L`.
- **What the result means**:
  - no candidate: `L` was skipped by a daylight saving change;
  - two candidates: `L` happened twice, and the first is the one to use;
  - one candidate: the usual case.
- **Checked on Node 22.23.2 (ICU tzdata 2026a)**:

  | Clock time         | Zone                | Moments                                     |
  | ------------------ | ------------------- | ------------------------------------------- |
  | `2018-11-04T00:30` | `America/Sao_Paulo` | none (clocks went 00:00 → 01:00)            |
  | `2018-11-04T00:00` | `America/Sao_Paulo` | none                                        |
  | `2018-11-04T01:00` | `America/Sao_Paulo` | `03:00Z`                                    |
  | `2018-11-04T00:30` | `America/Bahia`     | `03:30Z` (no daylight saving there in 2018) |
  | `2019-02-16T23:30` | `America/Sao_Paulo` | `2019-02-17T01:30Z` and `02:30Z`            |
  | `2026-12-17T22:30` | `America/Manaus`    | `2026-12-18T02:30Z`                         |

- **Where it is used**:
  - on every appointment write, for its start and its end: a skipped time is `APPT-004`;
  - on a change of the trip's zone, for every appointment of the trip: a skipped time is `TRIP-003`;
  - later, by the "Today" screen (#5), which needs the first moment.

**Rationale**:

- `Intl` is the time zone data the trips feature already relies on (its research R1), and it ships with Node, so no dependency.
- The two-offset probe works because no zone changes its offset twice within a day.

**Alternatives considered**:

- **A date library such as Luxon or date-fns-tz**: rejected. It is a new runtime dependency for about thirty lines (Principle III).
- **Postgres `AT TIME ZONE`**: rejected. It silently moves a skipped time forward, with no way to refuse it, and its rules can differ from Node's (R1).
- **Shifting a skipped time to the next valid one**: rejected. The spec refuses it, so the family sees the problem.

## R3. The `YYYY-MM-DDTHH:MM` format

**Decision**:

- A new decorator in `common/validation/validators.ts`, `IsLocalDateTime({ message })`, accepts exactly `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$`. The date must exist (the calendar logic of `IsCalendarDate` is reused), the hour must be 00–23 and the minute 00–59.
- Seconds, offsets, `Z`, a space instead of `T` and whitespace around the value are refused, so the value never depends on a zone.
- **No year window in the pipe**: a time outside the trip, which is within 2000–2099, is refused by the service with `APPT-003`. That is the more useful message, and FR-020 puts it after the field problems.

**Rationale**: one format, the one the app sends from its date and time pickers. `IsISO8601` accepts offsets, seconds and partial forms.

**Alternatives considered**:

- **Accepting any ISO 8601 string and converting it**: rejected. An offset would make the server's or the phone's zone matter again, which Principle VI forbids.

## R4. The four types

**Decision**:

- The codes are `transport` (flight or transport), `lodging`, `meal_or_tour` and `free_time`.
- They live in a constant, `APPOINTMENT_TYPES`, and are checked with `IsIn`, exactly as written: the app sends them from a picker.
- The column is `varchar(20)`, with no Postgres enum and no database check.
- The refusal lists the codes: "Tipo de compromisso inválido. Use transport, lodging, meal_or_tour ou free_time."

**Rationale**: the spec says adding a type is a change in code with no migration. A Postgres enum, or a check on the column, would need a migration to add a value.

**Alternatives considered**:

- **Portuguese codes**: rejected. Code stays in English. The app shows the Portuguese names, and so will the PDF (#6).

## R5. Text details: required, optional, trimmed, and links

**Decision**:

- **Title** (required): the trips feature's text rules.
  - `Trim`, `IsNotEmpty`, `IsString`, `MaxCodePoints(100)`, `IsSingleLine`.
  - It reuses a generalized form of `tripText` from the trips feature's `trip-fields.ts`.
- **Optional texts** (place, address, booking code, notes, link):
  - **Transforms**:
    - `Trim`;
    - then a new `BlankAsNull` transform: an empty or whitespace-only string becomes `null`.
  - **Validation**: `IsOptional`, which skips `null` and `undefined`, then `IsString` and `MaxCodePoints`. `IsSingleLine` applies to all but the notes.
  - **Storage**: `null` is stored as SQL `NULL` and returned as `null`.
  - **Edits**: an absent field (`undefined`) keeps its value, and `null` or a blank value clears it.
- **Link**: `IsUrl({ protocols: ['http', 'https'], require_protocol: true })` from class-validator. It was checked against validator 13.15.35:
  - **Accepted**:
    - `https://pousada.com.br/reserva?id=1`;
    - `https://maps.app.goo.gl/AbC123`;
    - a domain with accents.
  - **Refused**:
    - `www.pousada.com.br`;
    - `javascript:alert(1)`;
    - `ftp://x.com`;
    - an address with a space.

**Rationale**:

- For a required detail, `null` means "missing" (the trips feature's research R6).
- For an optional one, `null` is the natural way to clear it, which the spec asks for.
- Trimming before the length check makes the limits count what is saved.

**Alternatives considered**:

- **`ValidateIf(value !== undefined)` on the optional fields, as on the trips' edit DTO**: rejected. It would refuse `null`, which here means "clear".
- **Storing an empty string for absent details**: rejected. `null` keeps "absent" distinct, and the spec returns optional details "as absent".

## R6. "Inside the trip" and trip changes, under concurrent requests

**Decision**: every write that can break the link between a trip and its appointments runs in a transaction that locks the trip's row first.

- **Appointment add and edit**:
  - lock the trip with `FOR SHARE` (TypeORM `lock: { mode: 'pessimistic_read' }`);
  - check the appointment against the trip's dates and zone;
  - write.
  - Several appointment writes for the same trip do not block each other.
- **Trip edit**:
  - lock the trip with `FOR UPDATE` (`pessimistic_write`), which waits for the appointment writes holding `FOR SHARE`;
  - then, only if the zone or a date changes, load the trip's appointments and check them:
    - every start and end must exist in the new zone (`TRIP-003`);
    - every appointment must start no earlier than 00:00 of the new start date and end no later than 00:00 after the new end date (`TRIP-004`);
  - write the changed columns.
- **Why this is enough**: under Postgres's default `READ COMMITTED`, a statement that waited for a lock then reads the latest committed row.
  - An appointment saved first is seen by the trip edit that follows, which may refuse with `TRIP-004`.
  - A trip edit saved first is seen by the appointment write that follows, which may refuse with `APPT-003`.
- **Edits of the same appointment** keep "last write wins" per detail: only the changed details are written, as on trips.
  - A `start` or an `end` is written whole, its date with its time. Written column by column, a lone time could land on another edit's new date and make a time neither edit checked: outside the trip, or skipped by the clocks.
  - A start-only edit racing an end-only edit can break "end after start".
  - The check `CHK_appointments_end_after_start` catches it, and a `23514` violation with that name becomes `APPT-002`. This is the trips feature's pattern (its research R3).
  - Both edits are inside the trip on their own, so their combination is too.
- **Deleting a trip**: `DELETE` takes a row lock, so it waits for appointment writes holding `FOR SHARE`, then cascades to every appointment, the new ones included.
  - An appointment write that comes after the delete finds no trip and answers `TRIP-001`.
- **Neon**: the pooled connection runs PgBouncer in transaction mode, where row locks inside a transaction work. Nothing here needs a session-level feature.

**Rationale**:

- The spec requires that no appointment ever ends up outside its trip, even under concurrent requests (FR-010, SC-005).
- Only the database can serialize the two sides, and one row lock per write is the smallest way to do it.

**Alternatives considered**:

- **A database trigger that checks appointments against the trip**: rejected. It is Postgres code outside the migrations' usual scope, the refusal would have to be mapped back to `APPT-003` or `TRIP-004`, and it cannot be unit tested.
- **`SERIALIZABLE` isolation**: rejected. It needs retry loops on serialization failures.
- **A version column (optimistic locking)**: rejected. It refuses every concurrent edit, against "last write wins" (Principle V).
- **No locking**: rejected. A trip shrunk while an appointment is added on a removed day would leave that appointment outside the trip.

## R7. The trip view: days built in memory

**Decision**:

- **Where**: `GET /trips/:id` gains a `days` field, an addition to the contract (Principle V). `GET /trips` stays as it is.
- **How**: a pure function, `buildDays(trip, appointments)`, in `appointments/itinerary.ts`:
  - it lists every date from `startDate` to `endDate`, counted with `Date.UTC`;
  - an appointment covers the dates from its `startDate` to its last day, which is its `endDate`, or the day before when `endTime` is `00:00`;
  - each day lists the appointments that cover it, sorted with `compareAppointments`: start, then end (string comparison, R1), then title with `Intl.Collator('pt-BR', { sensitivity: 'base' })`, then `createdAt`.
- **Shape**: each day holds the full appointment objects, so an appointment that spans several days is repeated in each of them.
- **Queries**: the trip, then its appointments (`WHERE "tripId" = $1`, indexed), then the grouping in memory.

**Rationale**:

- The order and the grouping are pure functions, unit tested without a database (Principle VIII), like `compareTrips`.
- The full objects are what the app renders: a day is shown with no lookup.
- **Size**: a 30-day trip with 200 appointments and a lodging over 29 nights repeats about 230 objects of about 400 bytes, around 90 KB (SC-006).
- **The extreme case**: a trip whose end was typed decades away, holding an appointment that also spans decades, could exceed Vercel's 4.5 MB response limit. That needs two independent typos, so it is accepted. If it ever happens, a reference-based shape can be added without breaking the contract.

**Alternatives considered**:

- **Each appointment listed once, with each day holding only ids**: rejected for now. Every client would have to join the two lists, for a case that needs two typos.
- **Only the days that have appointments**: rejected. The spec lists every day of the trip, so the app shows the whole trip without working out its calendar.
- **`ORDER BY` in SQL**: rejected, for the collation reason of the trips feature's research R4.

## R8. Routes and identifiers

**Decision**:

- **Endpoints**: appointments are nested under their trip:
  - `POST /trips/:tripId/appointments`;
  - `PATCH /trips/:tripId/appointments/:id`;
  - `DELETE /trips/:tripId/appointments/:id`.
  - There is no endpoint to read one appointment or to list them, because the trip view returns them.
- **Ids**: both are plain strings, checked by the service (the trips feature's research R8).
  - A trip id that is not a UUID, or that matches no trip, is `TRIP-001`, without a query in the first case.
  - An appointment id that is not a UUID, or that matches no appointment, is `APPT-001`.
  - An appointment is always looked up by `{ id, tripId }`, so one of another trip is `APPT-001` too.

**Rationale**:

- The route makes FR-003 ("through its own trip") structural.
- Reading single appointments is not in the spec (Principle III).

**Alternatives considered**:

- **A flat `/appointments` resource with a `tripId` in the body**: rejected. It would let a body move an appointment between trips, which the spec forbids, and it needs a second check of ownership.

## R9. Refusals and their order

**Decision**:

- **`APPOINTMENT_ERRORS`**, in `appointments/constants/appointments.errors.ts`:
  - `NOT_FOUND`: `APPT-001`, 404;
  - `END_NOT_AFTER_START`: `APPT-002`, 400;
  - `OUTSIDE_TRIP`: `APPT-003`, 400;
  - `TIME_MISSING_IN_ZONE`: `APPT-004`, 400.
- **`TRIP_ERRORS` gains**:
  - `TIME_MISSING_IN_NEW_ZONE`: `TRIP-003`, 400;
  - `APPOINTMENTS_OUTSIDE_DATES`: `TRIP-004`, 400.
- **Order of the checks**:
  - **appointment writes**:
    1. the guard;
    2. the pipe (`VAL-001`);
    3. the trip (`TRIP-001`);
    4. the appointment (`APPT-001`);
    5. `APPT-004`;
    6. `APPT-002`;
    7. `APPT-003`.
  - **trip edits**:
    1. the guard;
    2. the pipe;
    3. `TRIP-001`;
    4. `TRIP-002`;
    5. `TRIP-003`;
    6. `TRIP-004`.

**Rationale**:

- These ids and messages are the spec's catalog.
- 400 keeps the rule refusals on the same status as `TRIP-002`. The app relies on the id, not the status.

## R10. Tests without a database

**Decision**: the tests are written from the spec before the code (CLAUDE.md). There are three layers, all in `npm run test:unit`.

- **Pure functions**, where most of the logic lives:
  - `local-time.ts`: format, existence, the skipped and repeated times of R2, and the next day;
  - `itinerary.ts`: `buildDays`, `compareAppointments`, and the last day of an appointment that ends at 00:00;
  - the trip-change checks: zone and dates against the appointments;
  - the new validators: `IsLocalDateTime` and `BlankAsNull`.
- **Services**, with a mocked `DataSource`:
  - its `transaction(cb)` calls `cb(manager)` with a mocked `EntityManager`;
  - they check the lock modes, the order of refusals, the diff-only edits, the race on the check mapped to `APPT-002`, and the trips service's new branch.
- **HTTP**, with supertest against `configureApp()`:
  - the real controllers, `AuthJwtGuard` and `AuthJwtStrategy`, and mocked services;
  - every `VAL-001` message, unknown fields, `null` and blank in edits, and the new trip view.
  - The trips test helper is reused and extended.

**Rationale**: Principle VIII. The concurrency guarantee itself (R6) needs a database. It is checked by hand in the quickstart, with two `psql` sessions.

## R11. Migration

**Decision**: one additive migration, `CreateAppointments`, generated with `npm run migration generate CreateAppointments` after `Appointment` is added to the CLI DataSource's entity list (a CLAUDE.md pitfall).

- It creates the `appointments` table and its index on `"tripId"`.
- It adds a foreign key to `trips(id)` with `ON DELETE CASCADE`.
- It adds the check `CHK_appointments_end_after_start`.
- The `trips` table does not change.

**Rationale**:

- Principle VI: the migration is additive, so it can run before the code that uses it.
- The cascade delivers FR-019 and the trips feature's FR-011.
- What it freezes is listed in the spec's assumptions: the column limits, the `date` plus `time` storage and the cascade. The four types and the `YYYY-MM-DDTHH:MM` format live in code.
