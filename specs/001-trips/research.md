# Research: Trips

Phase 0 of the plan for [spec.md](./spec.md). Each decision was checked against the code on `main` (NestJS 11, TypeORM 0.3.31, class-validator 0.14, Node 22.23.2 with ICU 78.2 and tzdata 2026a) and against the local Postgres 16.

## R1. Which time zones a trip can have

**Decision**: the 16 IANA zones of Brazil, written as a constant in the code and looked up in a lower-case table. Trips happen in Brazil (the user's decision in the plan review on 2026-12-05).

- **Source**: the `BR` rows of `zone1970.tab`, IANA release **2025b**, the copy in the `postgres:16` image of `docker-compose.yml`. The zones are:
  - `America/Noronha`, `America/Belem`, `America/Fortaleza`, `America/Recife`;
  - `America/Araguaina`, `America/Maceio`, `America/Bahia`, `America/Sao_Paulo`;
  - `America/Campo_Grande`, `America/Cuiaba`, `America/Santarem`, `America/Porto_Velho`;
  - `America/Boa_Vista`, `America/Manaus`, `America/Eirunepe`, `America/Rio_Branco`.
- **Aliases left out**: `Brazil/East`, `Brazil/West`, `Brazil/Acre` and `Brazil/DeNoronha` are refused. The list stays to one name per zone.
- **Checked against `Intl`**: Node accepts all 16 and resolves each to the same spelling. The appointments, "Today" and PDF features can therefore compute local times with `Intl` in the trip's zone.
- **Lookup**: a `Map` from the lower-case name to the IANA spelling answers both questions at once, "is it valid?" and "how is it spelled?".
- **Updating**: change the constant and its test, and record the IANA release. This is needed for a trip abroad, or if IANA splits or merges a zone in Brazil.

**Rationale**:

- **The zone is still needed inside Brazil**:
  - the country spans four offsets: UTC−2 in Noronha, UTC−3 in Brasília, UTC−4 in Manaus, UTC−5 in Acre;
  - the server runs in UTC;
  - Principle VI puts day boundaries, "today" and the PDF in the trip's zone.
- **A short, closed list is right for the family**:
  - the app can show it as a picker;
  - nobody can save `EST` or `Asia/Kolkata` by mistake;
  - it needs no generated file, runtime dependency, network or database (Principles VII and VIII).

**Alternatives considered**:

- **The whole IANA list, 597 names generated from `tzdata.zi`**: the first plan. Dropped in the review, because trips happen in Brazil.
- **No zone at all, with `America/Sao_Paulo` for every trip**: rejected.
  - Every trip to the North, the Center-West or Noronha would show times 1 to 2 hours off.
  - It contradicts Principle VI ("Every trip has the IANA time zone of its destination").
- **Four representative zones**, one per offset: rejected. If daylight saving time ever returns to some Brazilian states, the city zones are what carry the difference.
- **Validating with `Intl` only**: rejected. It accepts offsets such as `-03:00` and every zone of the world, and it resolves aliases instead of refusing them.

## R2. Calendar dates that never shift

**Decision**:

- **Storage**: `startDate` and `endDate` are Postgres `date` columns, typed `string` (`YYYY-MM-DD`) in the entity.
- **Validation**: a custom decorator checks three things:
  - the exact `YYYY-MM-DD` pattern;
  - that the date exists, by building it with `Date.UTC` and reading it back;
  - that the year is from 2000 to 2099.
- **Comparison**: because the strings have a fixed width, the "end not before start" rule is a plain string comparison.

**Rationale**:

- TypeORM hydrates `date` columns with `DateUtils.mixedDateToDateString` (`PostgresDriver.prepareHydratedValue`). The value reaches the code as `YYYY-MM-DD`, with no instant and no zone, so neither the server's zone nor the phone's can move it (FR-005, SC-005).
- `class-validator`'s `IsISO8601` also accepts full date-times, and it does not know the year window.

**Alternatives considered**:

- **`timestamptz` at midnight**: rejected. A date is not an instant, and midnight in which zone?
- **`IsDateString` / `IsISO8601({ strict: true })` alone**: rejected, because they accept times and know nothing of the year window.

## R3. "End not before start", even under concurrent edits

**Decision**: the rule is enforced in three places.

1. **The service** checks it on the trip as it would be after the change, and refuses with `TRIP-002`.
2. **The database** has a named check constraint, `CHK_trips_end_not_before_start` (`"endDate" >= "startDate"`), declared with `@Check` so that `migration generate` emits it.
3. **Edits write only the changed columns** (`repository.update(id, changes)`). If two edits race, one moving the start and the other moving the end, the second write violates the constraint. The service catches that `QueryFailedError` (code `23514`, that constraint name) and throws `TRIP-002`.

**Rationale**:

- The service check gives a clean `TRIP-002` in the normal case.
- Only the database can see the race (FR-006, spec edge case "two family members editing").
- Writing only the changed columns keeps "last change saved wins" for the other fields (Principle V).

**Alternatives considered**:

- **Optimistic locking with a version column**: rejected. It refuses every concurrent edit, which contradicts "last write wins".
- **`save()` of the whole merged entity**: rejected. It would rewrite the other date with a stale value, and the race would pass silently.

## R4. A deterministic list order that tests can check

**Decision**:

- The service loads every trip and sorts it in memory with a pure comparator, `compareTrips`: start date, then end date (string comparison), then name with `Intl.Collator('pt-BR', { sensitivity: 'base' })`, then `createdAt`.
- It is checked against the spec: "avião" < "Ávila" < "Óbidos" < "porto" < "Zurique", and "Ávila" ties with "avila".

**Rationale**:

- An `ORDER BY name` depends on the database collation, which may differ between Neon and the Docker Postgres.
- An in-memory comparator can be unit tested without a database (Principle VIII).
- With a family's handful of trips (SC-006 counts 50), loading them all costs nothing.

**Alternatives considered**:

- **`ORDER BY ... COLLATE "pt-BR-x-icu"`**: rejected. It needs ICU collations on both databases and cannot be tested without one.

## R5. Text rules: whitespace, length and line breaks

**Decision**:

- **Whitespace**: name and destination are trimmed with `class-transformer`'s `@Transform`. The global `ValidationPipe` gets `transform: true`, so the handler receives the trimmed DTO instance instead of the raw body.
- **Length**: counted in code points (`[...value].length`) with a small custom decorator. The column is `varchar(100)`, which Postgres counts in characters, the same unit.
- **Line breaks**: `\r`, `\n`, `U+2028` or `U+2029` inside the text are refused.

**Rationale**:

- Without `transform: true`, the pipe validates a transformed copy but hands the handler the original body, so trimming would have to happen twice.
- `MaxLength` counts UTF-16 units: `'🏖️'.length` is 3 while its code points are 2. That would disagree with the database and with the spec.
- `transform: true` without implicit conversion changes nothing else for the login DTOs, which hold strings only.

**Alternatives considered**: trimming in the service. Rejected, because validation must already see the trimmed value: text made only of whitespace counts as missing, and the 100-character limit applies after trimming.

## R6. Partial edits: `null`, empty values and edits that change nothing

**Decision**:

- **Every field of the update DTO** uses `@ValidateIf((_, value) => value !== undefined)` instead of `@IsOptional()`.
  - `@IsOptional()` skips both `null` and `undefined`, and a `null` would reach the `NOT NULL` column as a 500.
  - With `ValidateIf`, `null` goes through `IsNotEmpty`/`IsString` and is refused as missing.
- **The service** merges the sent fields into the loaded trip and validates the dates on the result. It then computes the changed columns:
  - none: it returns the trip as it is, with no `UPDATE`;
  - otherwise: it runs `repository.update`, where TypeORM sets the `@UpdateDateColumn` (`UpdateQueryBuilder`), and reloads the trip.

**Rationale**: this matches FR-010. "Last changed" moves only on a real change, and an empty edit is harmless.

**Alternatives considered**: `PartialType(CreateTripDto)` from `@nestjs/swagger`. Rejected, because it keeps `@IsOptional` semantics, which let `null` through.

## R7. One error catalog for every refusal, app-wide

**Decision**:

- **Validation**: the `ValidationPipe` gets an `exceptionFactory`. It flattens the `ValidationError` tree into the decorators' Portuguese messages and maps `whitelistValidation` to "O campo {campo} não é permitido.". It then throws `COMMON_ERRORS.INVALID_FIELDS(messages)` (`VAL-001`, 400, with the full list).
  - `VAL-001` is the one catalog entry built per request, because its message list varies. It is a function in the catalog file with a stable id. That is still the catalog, not an ad-hoc exception; CLAUDE.md's Errors rule is updated to say so.
- **Session**: `AuthJwtGuard.handleRequest` throws `AUTH_ERRORS.INVALID_SESSION` (`AUTH-003`, 401) when there is no user. That covers a missing, malformed or expired token, and a token without a subject.
  - The entry is renamed from `MISSING_SUBJECT`. Its id and message stay the same.
- **Trips**: `TRIP_ERRORS` holds `NOT_FOUND` (`TRIP-001`, 404) and `END_BEFORE_START` (`TRIP-002`, 400).
- **Everything else**: `AllExceptionsFilter` gives a catalog id to any `HttpException` that arrives without one, by status:
  - 429 (throttler) becomes `REQ-001` "Muitas requisições. Aguarde um minuto e tente novamente.";
  - 404 (unknown route) becomes `REQ-002` "Endereço não encontrado.";
  - any other 4xx, such as malformed JSON, becomes `REQ-003` "Requisição inválida.";
  - a non-HTTP error becomes `SRV-003` "Erro interno no servidor." (500).
  - The original error is still logged. The `DB-<code>` answers of `TypeormExceptionFilter` are already in Portuguese and keep their ids.
- **Order of checks**:
  1. the guard (session);
  2. the global pipe (every field problem at once);
  3. the service ("trip not found", then "end before start").

  This is the order FR-014 asks for.

**Rationale**:

- Today validation errors answer `id: "unknown"` with class-validator's English defaults, the guard answers Passport's `Unauthorized`, and route and throttling errors have no id.
- FR-017 and SC-007 forbid all of these, and Principle V wants a stable id on every error.
- The change belongs in `configureApp()` and in the shared filter, so it applies to `main.ts` and to the Vercel handler alike (Principle VII).

**Alternatives considered**:

- **One exception per field**: rejected. FR-014 lists every problem in a single refusal.
- **A custom `ThrottlerGuard`**: rejected. The filter's mapping by status covers throttling, unknown routes and body-parser errors in one place.

## R8. Malformed trip identifiers

**Decision**: the controller takes `:id` as a plain string. The service answers `TRIP-001` for an identifier that is not a UUID (`isUUID` from class-validator), without querying the database.

**Rationale**:

- Nest's `ParseUUIDPipe` answers 400 in English.
- Param pipes run alongside body validation in no guaranteed order, which would break FR-014's order.
- Postgres would answer `22P02` for a malformed UUID, which becomes a 500.

**Alternatives considered**: a custom param pipe that throws `TRIP-001`. Rejected, for the same ordering problem.

## R9. Testing without a database

**Decision**: there are two kinds of unit tests, both under `tests/unit/`. They are written from the spec before the code, as CLAUDE.md requires.

- **Service tests**: `TripsService` with a mocked `Repository<Trip>`. They cover:
  - creation;
  - the order of the list, ties included;
  - not found and malformed ids;
  - partial edits (merge, `TRIP-002`, no `UPDATE` when nothing changes);
  - the constraint race mapped to `TRIP-002`;
  - deletion, including a missing trip.
- **HTTP tests**: supertest against a test app built with `configureApp()`.
  - The test app has the real `TripsController`, `AuthJwtGuard` and `AuthJwtStrategy`, a `JwtService` signing real tokens, and a mocked `TripsService`.
  - They cover every refusal of the catalog (session, `VAL-001` messages, unknown fields), case normalization of time zones, `null` in edits, and the order of refusals.
- **Smaller pure tests**:
  - the time zone lookup: letter case, the 16 zones accepted, aliases and other countries refused, and every listed name accepted by `Intl`;
  - the calendar date and code-point validators;
  - the filter's fallback ids.

**Rationale**:

- Principle VIII: unit tests need no database, run in CI and cover the success path, the failure paths and the boundaries.
- `tests/unit/bootstrap.unit.spec.ts` already builds an app this way.

**Alternatives considered**: integration tests against Postgres. They stay optional and out of CI. The quickstart instead checks the migration, the constraint and the date round-trip by hand against the Docker database.

## R10. Migration and the schema freeze

**Decision**:

- One additive migration, `CreateTrips`, generated with `npm run migration generate CreateTrips` after `Trip` is added to the CLI DataSource's entity list (a CLAUDE.md pitfall).
- No foreign key or cascade yet: nothing belongs to a trip. Feature #4 adds the appointments table with `ON DELETE CASCADE` toward `trips`, which delivers FR-011 for its data.

**Rationale**:

- Principle VI: the migration is additive, so it can run before the code that uses it.
- Everything frozen with it is listed in the spec's assumptions: `varchar(100)`, `date` columns, the check constraint and no authorship column. The year window and the time zone list live in code, so they can change without a migration.

**Alternatives considered**:

- **A database check for the year window**: rejected. It would freeze a default the family may want to change later, and the app already enforces it.
