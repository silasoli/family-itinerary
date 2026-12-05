# Data Model: Trips

Phase 1 of the plan for [spec.md](./spec.md). The research behind each choice is in [research.md](./research.md).

## Entity: `Trip`

Table `trips`, created by the migration `CreateTrips`. Column names follow the existing entities: camelCase, quoted in SQL.

| Column        | Type           | Null | Default              | Notes                                                                                                                                                          |
| ------------- | -------------- | ---- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`          | `uuid`         | no   | `uuid_generate_v4()` | Primary key (Principle VI). The `uuid-ossp` extension comes from `InitSchema`.                                                                                 |
| `name`        | `varchar(100)` | no   |                      | Trimmed, 1–100 code points, one line (FR-004).                                                                                                                 |
| `destination` | `varchar(100)` | no   |                      | Same rules as `name`.                                                                                                                                          |
| `startDate`   | `date`         | no   |                      | Calendar date, hydrated as `YYYY-MM-DD` (FR-005).                                                                                                              |
| `endDate`     | `date`         | no   |                      | Calendar date, never before `startDate` (FR-006).                                                                                                              |
| `timeZone`    | `varchar(64)`  | no   |                      | One of Brazil's 16 IANA zones, spelled as in the database (FR-007). The 64 characters leave room for any IANA name, so a later trip abroad needs no migration. |
| `createdAt`   | `timestamptz`  | no   | `now()`              | `@CreateDateColumn`. The last tie-break of the list (FR-008).                                                                                                  |
| `updatedAt`   | `timestamptz`  | no   | `now()`              | `@UpdateDateColumn`. Moves only when a detail changes (FR-010, FR-016).                                                                                        |

**Constraint**: `CHK_trips_end_not_before_start CHECK ("endDate" >= "startDate")`, declared with `@Check` on the entity so that `migration generate` emits it.

- It is what guarantees FR-006 when two edits race (research R3).
- A violation (`23514` with this name) becomes `TRIP-002`.

**Indexes**: only the primary key. The list loads every trip and sorts it in memory (research R4).

**Relationships**:

- None in this feature. Who registered a trip is not recorded (spec Assumptions).
- Feature #4 adds the appointments table with a foreign key to `trips.id` and `ON DELETE CASCADE`. That cascade is what makes FR-011 delete everything that belongs to a trip.

**CLI DataSource**: `Trip` is added to the entity list in `src/database/data-source.ts`, otherwise `migration generate` does not see it (CLAUDE.md pitfall).

## Validation rules

The rules apply on creation and, for every detail that is sent, on edit. Field rules are checked by the global pipe, and every problem is reported together in `VAL-001`.

| Detail          | Rule                                            | Refused when                                                                                         | Message (pt-BR)                                                                                                                              |
| --------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`          | text, trimmed, 1–100 code points, no line break | missing, `null`, empty or only whitespace                                                            | "Informe o nome da viagem."                                                                                                                  |
|                 |                                                 | over 100 code points                                                                                 | "O nome pode ter até 100 caracteres."                                                                                                        |
|                 |                                                 | a line break inside                                                                                  | "O nome deve ter uma linha só."                                                                                                              |
|                 |                                                 | not text                                                                                             | "O nome deve ser um texto."                                                                                                                  |
| `destination`   | same as `name`                                  | same cases                                                                                           | "Informe o destino da viagem.", "O destino pode ter até 100 caracteres.", "O destino deve ter uma linha só.", "O destino deve ser um texto." |
| `startDate`     | `YYYY-MM-DD`, an existing date, years 2000–2099 | missing or `null`                                                                                    | "Informe a data de início."                                                                                                                  |
|                 |                                                 | wrong format or a date that does not exist                                                           | "Data de início inválida. Use o formato AAAA-MM-DD."                                                                                         |
|                 |                                                 | year outside 2000–2099                                                                               | "A data de início deve estar entre 2000 e 2099."                                                                                             |
| `endDate`       | same as `startDate`                             | same cases                                                                                           | "Informe a data de fim.", "Data de fim inválida. Use o formato AAAA-MM-DD.", "A data de fim deve estar entre 2000 e 2099."                   |
| `timeZone`      | one of Brazil's 16 IANA zones, any letter case  | missing or `null`                                                                                    | "Informe o fuso horário do destino."                                                                                                         |
|                 |                                                 | not in the list (aliases such as `Brazil/East`, other countries, offsets and abbreviations included) | "Fuso horário inválido. Use um fuso do Brasil, como America/Sao_Paulo."                                                                      |
| any other field | not accepted                                    | present                                                                                              | "O campo {campo} não é permitido."                                                                                                           |

**Rules that need the saved trip** are checked by the service, after the field rules:

1. On open, edit and delete, an identifier that is not a UUID, or that matches no row, is refused with `TRIP-001`.
2. On create and edit, if `endDate < startDate` on the trip as it would be after the change, it is refused with `TRIP-002`.

## Normalization

- **`name` and `destination`**: whitespace is trimmed before validation. What is saved is the trimmed text.
- **`timeZone`**: the input is looked up in lower case among Brazil's 16 zones and replaced by the IANA spelling. For example, `america/sao_paulo` becomes `America/Sao_Paulo`, and `AMERICA/MANAUS` becomes `America/Manaus`. A name with whitespace around it is not in the list.
- **Dates**: stored and returned exactly as sent, with no conversion. A date with whitespace around it is refused as invalid.
- **Dates and `timeZone`** are not trimmed, but a value made only of whitespace counts as missing, as for every detail.

## Edits

PATCH semantics:

| Field sent as                   | Effect                         |
| ------------------------------- | ------------------------------ |
| absent                          | keeps the saved value          |
| a valid value                   | replaces the saved value       |
| `null`, `""` or only whitespace | refused as missing (`VAL-001`) |

The service merges the fields sent into the saved trip, checks the date rule on the result and computes the columns that actually change:

- **No change**, with an empty body or the same values: the trip is returned as it is, with no `UPDATE`, and `updatedAt` stays the same.
- **Some change**: `UPDATE` of the changed columns only. `updatedAt` is set by TypeORM, and the trip is reloaded and returned.

Concurrent edits resolve as "last write wins" per column. Only the date constraint can refuse an edit that was valid on its own (research R3).

## List order

The service has a pure comparator, `compareTrips(a, b)`, that sorts by:

1. `startDate`, ascending (string comparison of `YYYY-MM-DD`);
2. `endDate`, ascending;
3. `name`, with `Intl.Collator('pt-BR', { sensitivity: 'base' })`, so that "avião" < "Ávila" < "Óbidos" < "porto" < "Zurique";
4. `createdAt`, ascending.

## Lifecycle

A trip is created, edited any number of times and deleted. There are no other states. Deletion is permanent (spec Assumptions) and returns `TRIP-001` afterwards.
