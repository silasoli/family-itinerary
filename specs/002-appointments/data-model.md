# Data Model: Appointments by Day

Phase 1 of the plan for [spec.md](./spec.md). The research behind each choice is in [research.md](./research.md).

## Entity: `Appointment`

Table `appointments`, created by the migration `CreateAppointments`. Column names follow the existing entities: camelCase, quoted in SQL.

| Column        | Type            | Null | Default              | Notes                                                                                                                   |
| ------------- | --------------- | ---- | -------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `id`          | `uuid`          | no   | `uuid_generate_v4()` | Primary key (Principle VI).                                                                                             |
| `tripId`      | `uuid`          | no   |                      | Foreign key to `trips.id`, `ON DELETE CASCADE`, indexed (FR-003, FR-019). Set on creation and never changed.            |
| `type`        | `varchar(20)`   | no   |                      | One of `transport`, `lodging`, `meal_or_tour`, `free_time` (FR-004, research R4). Checked in code, not in the database. |
| `title`       | `varchar(100)`  | no   |                      | Trimmed, 1–100 code points, one line (FR-006).                                                                          |
| `startDate`   | `date`          | no   |                      | Date of the start, as the clock at the destination reads it (FR-008, research R1).                                      |
| `startTime`   | `time(0)`       | no   |                      | Clock time of the start, to the minute. Hydrated as `HH:MM:SS`.                                                         |
| `endDate`     | `date`          | no   |                      | Date of the end.                                                                                                        |
| `endTime`     | `time(0)`       | no   |                      | Clock time of the end. `00:00` means the end of the day before.                                                         |
| `place`       | `varchar(150)`  | yes  |                      | Optional, trimmed, one line (FR-005).                                                                                   |
| `address`     | `varchar(200)`  | yes  |                      | Optional, trimmed, one line.                                                                                            |
| `bookingCode` | `varchar(100)`  | yes  |                      | Optional, trimmed, one line.                                                                                            |
| `notes`       | `varchar(2000)` | yes  |                      | Optional, trimmed, may have several lines.                                                                              |
| `link`        | `varchar(2000)` | yes  |                      | Optional, an `http://` or `https://` address (FR-007).                                                                  |
| `createdAt`   | `timestamptz`   | no   | `now()`              | `@CreateDateColumn`. The last tie-break of a day's order (FR-013).                                                      |
| `updatedAt`   | `timestamptz`   | no   | `now()`              | `@UpdateDateColumn`. Moves only when a detail changes (FR-015, FR-022).                                                 |

**Constraint**: `CHK_appointments_end_after_start CHECK (("endDate" + "endTime") > ("startDate" + "startTime"))`, declared with `@Check` on the entity.

- In Postgres, a `date` plus a `time` is a `timestamp` without zone, so the check compares clock times. That is the same as comparing moments (research R1).
- It guarantees FR-009 when an edit of the start races an edit of the end (research R6). A violation (`23514` with this name) becomes `APPT-002`.

**Foreign key**: `tripId` → `trips(id)` `ON DELETE CASCADE`, declared with `@ManyToOne(() => Trip, { onDelete: 'CASCADE' })` and `@JoinColumn({ name: 'tripId' })`, plus `@Column('uuid') tripId` to read the id without a join.

- Deleting a trip deletes its appointments (FR-019).
- `Trip` gets no `@OneToMany`: nothing loads appointments through the trip entity.

**Index**: `@Index()` on `tripId`. Both the trip view and the trip-change checks read `WHERE "tripId" = $1`.

**CLI DataSource**: `Appointment` is added to the entity list in `src/database/data-source.ts`, otherwise `migration generate` does not see it (CLAUDE.md pitfall).

## Changes to `Trip`

No column changes. The rules change:

- **Time zone**: it may change at any time. Appointments keep their stored dates and clock times, so nothing else is written. The change is refused with `TRIP-003` when the start or the end of an appointment does not exist in the new zone.
- **Dates**: they may change only while every appointment stays inside them, otherwise the change is refused with `TRIP-004`.

## Exchange format

| API field | Columns                   | Format                                                        |
| --------- | ------------------------- | ------------------------------------------------------------- |
| `start`   | `startDate` + `startTime` | `YYYY-MM-DDTHH:MM`, clock time at the destination, no offset. |
| `end`     | `endDate` + `endTime`     | Same.                                                         |

Writing splits the string at the `T`. Reading joins `startDate`, `T` and the first five characters of `startTime`.

## Validation rules

The rules apply on creation and, for every detail that is sent, on edit. Field rules are checked by the global pipe, and every problem is reported together in `VAL-001`.

| Detail          | Rule                                                             | Refused when                                                                                               | Message (pt-BR)                                                                                                                            |
| --------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `type`          | one of the four codes, exactly as written                        | missing, `null`, empty or only whitespace                                                                  | "Informe o tipo do compromisso."                                                                                                           |
|                 |                                                                  | not one of the codes                                                                                       | "Tipo de compromisso inválido. Use transport, lodging, meal_or_tour ou free_time."                                                         |
| `title`         | text, trimmed, 1–100 code points, no line break                  | missing, `null`, empty or only whitespace                                                                  | "Informe o título do compromisso."                                                                                                         |
|                 |                                                                  | not text                                                                                                   | "O título deve ser um texto."                                                                                                              |
|                 |                                                                  | over 100 code points                                                                                       | "O título pode ter até 100 caracteres."                                                                                                    |
|                 |                                                                  | a line break inside                                                                                        | "O título deve ter uma linha só."                                                                                                          |
| `start`         | `YYYY-MM-DDTHH:MM`, an existing date, hour 00–23, minute 00–59   | missing, `null`, empty or only whitespace                                                                  | "Informe o início do compromisso."                                                                                                         |
|                 |                                                                  | any other format (seconds, offset, `Z`, a space, whitespace around), or a date or time that does not exist | "Início inválido. Use o formato AAAA-MM-DDTHH:MM."                                                                                         |
| `end`           | same as `start`                                                  | same cases                                                                                                 | "Informe o fim do compromisso.", "Fim inválido. Use o formato AAAA-MM-DDTHH:MM."                                                           |
| `place`         | optional text, trimmed, up to 150 code points, no line break     | not text                                                                                                   | "O local deve ser um texto."                                                                                                               |
|                 |                                                                  | over 150 code points                                                                                       | "O local pode ter até 150 caracteres."                                                                                                     |
|                 |                                                                  | a line break inside                                                                                        | "O local deve ter uma linha só."                                                                                                           |
| `address`       | same as `place`, up to 200                                       | same cases                                                                                                 | "O endereço deve ser um texto.", "O endereço pode ter até 200 caracteres.", "O endereço deve ter uma linha só."                            |
| `bookingCode`   | same as `place`, up to 100                                       | same cases                                                                                                 | "O código de reserva deve ser um texto.", "O código de reserva pode ter até 100 caracteres.", "O código de reserva deve ter uma linha só." |
| `notes`         | optional text, trimmed, up to 2000 code points, several lines    | not text                                                                                                   | "As observações devem ser um texto."                                                                                                       |
|                 |                                                                  | over 2000 code points                                                                                      | "As observações podem ter até 2000 caracteres."                                                                                            |
| `link`          | optional `http://` or `https://` address, up to 2000 code points | not text                                                                                                   | "O link deve ser um texto."                                                                                                                |
|                 |                                                                  | over 2000 code points                                                                                      | "O link pode ter até 2000 caracteres."                                                                                                     |
|                 |                                                                  | not such an address (no scheme, another scheme, spaces)                                                    | "O link deve começar com http:// ou https://."                                                                                             |
| any other field | not accepted                                                     | present                                                                                                    | "O campo {campo} não é permitido."                                                                                                         |

An optional detail sent as `null`, `""` or only whitespace is not a problem: it is saved as absent (`null`).

**Rules that need saved data** are checked by the service, after the field rules, in this order (FR-020):

1. `TRIP-001`: the trip id is not a UUID, or matches no trip.
2. `APPT-001` (edit and delete only): the appointment id is not a UUID, or matches no appointment of that trip.
3. `APPT-004`: the start or the end does not exist in the trip's zone (research R2).
4. `APPT-002`: the end is not after the start.
5. `APPT-003`: the start is before `{trip.startDate}T00:00`, or the end is after `{day after trip.endDate}T00:00`.

Checks 3 to 5 apply to the appointment as it would be after the edit.

## Normalization

- **Texts**: whitespace around them is trimmed before validation. An optional text that is left empty becomes `null`.
- **`type`, `start` and `end`**: kept exactly as sent, never trimmed. A value made only of whitespace counts as missing.
- **Times**: stored as sent, with no conversion. `startTime` comes back as `HH:MM:SS` and is returned as `HH:MM`.

## Edits

PATCH semantics:

| Field sent as                   | Required detail (`type`, `title`, `start`, `end`) | Optional detail (`place`, `address`, `bookingCode`, `notes`, `link`) |
| ------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------- |
| absent                          | keeps the saved value                             | keeps the saved value                                                |
| a valid value                   | replaces the saved value                          | replaces the saved value                                             |
| `null`, `""` or only whitespace | refused as missing (`VAL-001`)                    | clears it (`null`)                                                   |

The service merges the sent fields into the saved appointment, runs checks 3 to 5 on the result and computes the columns that actually change:

- **No change**: the appointment is returned as it is, with no `UPDATE`, and `updatedAt` stays the same.
- **Some change**: `UPDATE` of the changed details only, then reload. A `start` or an `end` that changes is written whole, its date and its time together, even when one of them stays: a lone time written over another edit's new date would make a time neither edit checked (research R6).

## Trip edits

`PATCH /trips/:id` keeps its rules (the trips feature's data model) and adds two checks after `TRIP-002`. They run only when the zone or a date changes, on the trip's appointments loaded under the trip's row lock (research R6):

- **`TRIP-003`**: the zone changes, and the start or the end of some appointment does not exist in the new zone.
- **`TRIP-004`**: a date changes, and some appointment starts before `{new startDate}T00:00` or ends after `{day after new endDate}T00:00`.

## Days of a trip

Built in memory by `buildDays(trip, appointments)` for `GET /trips/:id` (research R7):

- **Days**: every date from `trip.startDate` to `trip.endDate`, in order.
- **Coverage**: an appointment covers the dates from its `startDate` to its last day.
  - Its last day is its `endDate`, or the day before when `endTime` is `00:00`.
  - It appears in full on each date it covers.
- **Order within a day** (`compareAppointments`):
  1. `start`, ascending (string comparison);
  2. `end`, ascending;
  3. `title`, with `Intl.Collator('pt-BR', { sensitivity: 'base' })`;
  4. `createdAt`, ascending.

## Lifecycle

An appointment is created in one trip, edited any number of times and deleted. There are no other states. It is also deleted when its trip is. Deletion is permanent, and returns `APPT-001` afterwards.
