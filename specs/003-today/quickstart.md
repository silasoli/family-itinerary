# Quickstart: validating the Today screen locally

How to check that the feature works, end to end, on your machine. Everything here is local: the Docker Postgres and the API running with `npm run start:dev`, with no production check before the MVP is ready. The endpoint is in [contracts/today-api.md](./contracts/today-api.md), the changes to the trip and appointment endpoints in [contracts/itinerary-api-changes.md](./contracts/itinerary-api-changes.md), and the refusals in [contracts/errors.md](./contracts/errors.md).

## 1. Prerequisites

```bash
docker compose up -d     # local Postgres
npm run migration:run    # nothing new: InitSchema, CreateTrips, CreateAppointments
npm run start:dev        # API on PORT (3000 below)
```

This feature has no migration. Check that the schema still matches the entities:

```bash
npm run migration generate Nothing   # expected: "No changes in database schema were found"
```

## 2. Automated checks

```bash
npm run test:unit
npm run lint:check
npm run format:check
npm run build
```

All must pass. The unit tests cover the spec's acceptance scenarios without a database, with a fixed `Clock` and the process's zone set far from UTC.

## 3. A session token and the example trip

Get a token as in the trips feature's [quickstart](../001-trips/quickstart.md), section 3, then:

```bash
API=http://localhost:3000
AUTH="Authorization: Bearer $TOKEN"
```

On Windows, Git Bash passes arguments to `curl` in the system code page, which mangles accents. Send every body with accents from a UTF-8 file, with `--data-binary @file.json`.

Start from an empty `trips` table, so that trips left by earlier tests do not get in the way:

```bash
docker compose exec -T postgres psql -U itinerary -d itinerary -c 'DELETE FROM trips'
```

Register the example trip of the spec ("Férias de dezembro", Salvador, 2026-12-17 to 2027-01-03, `America/Bahia`) and its six appointments, as in the appointments feature's [quickstart](../002-appointments/quickstart.md). Keep the trip's `id` as `TRIP`.

## 4. Today (User Stories 1, 2 and 5)

The real clock is not during the trip, so these checks use the preview moment. The unit tests cover the real clock.

```bash
curl -s "$API/today?at=2026-12-20T11:00" -H "$AUTH"
```

- **200**: `status` `in_progress`, `date` `2026-12-20`, `now` `2026-12-20T11:00`, four `appointments` (Pousada, Passeio, Almoço, Jantar), and `nextAppointment` "Almoço no Mercado Modelo".
- **`at=2026-12-20T12:30`**: still "Almoço". **`at=2026-12-20T12:31`**: "Jantar na Barra".
- **`at=2026-12-20T22:30`**: the next appointment is "Praia do Forte".
- **`at=2027-01-03T13:00`**: `in_progress`, one appointment (Pousada), `nextAppointment` `null`.
- **`at=2026-12-15T10:00`**: `upcoming`, `appointments` `[]`, `nextAppointment` "Voo GRU → SSA".
- **`at=2026-12-20`**: answers as at `2026-12-20T00:00`, and the next appointment is "Passeio no Pelourinho".
- **`at=2027-01-04`** (nothing after the example trip): `status` `none`, with `trip`, `date`, `now` and `nextAppointment` `null`, and `appointments` `[]`.
- **No `at`**: a `200` for the current moment. Today's date (2026-12) is before the trip, so `upcoming`.

Refusals:

- **`at=2026-12-20T12:31:00`, `at=20/12/2026`, `at=2026-12-20T24:00`, `at=2027-02-30`**: `400 VAL-001`, "Data inválida. Use AAAA-MM-DD ou AAAA-MM-DDTHH:MM."
- **`at=1999-12-31`**: `400 VAL-001`, "A data deve estar entre 2000 e 2099."
- **`?dia=2026-12-20`**: `400 VAL-001`, "O campo dia não é permitido."
- **`at=` (blank)**: `200`, as with no `at`.
- **No `Authorization` header**: `401 AUTH-003`.

## 5. One trip at a time (User Story 3)

With the example trip in place, register trips with these dates (any name, `America/Bahia`):

| Dates                    | Expected                                |
| ------------------------ | --------------------------------------- |
| 2027-01-02 to 2027-01-10 | `400 TRIP-005`                          |
| 2026-12-22 to 2026-12-23 | `400 TRIP-005`                          |
| 2026-12-10 to 2026-12-17 | `201` (ends on the example's first day) |
| 2027-01-03 to 2027-01-07 | `201` (keep its `id` as `RECIFE`)       |
| 2027-01-03 to 2027-01-03 | `400 TRIP-005` (same start as Recife)   |

Then:

- **`PATCH /trips/$RECIFE` with `{"startDate":"2027-01-02"}`**: `400 TRIP-005`, and nothing changes.
- **`PATCH /trips/$RECIFE` with `{"name":"Recife e Olinda"}`**: `200`. No date check.

## 6. The day of change (User Story 4)

Set up the spec's data for User Story 4:

- add "Almoço de despedida" (2027-01-03T12:30 to 2027-01-03T13:30) to the example trip;
- change Recife's zone to `America/Recife`;
- add to Recife "Voo SSA → REC" (2027-01-03T15:00 to 16:10) and "Hotel em Boa Viagem" (2027-01-03T17:00 to 2027-01-07T11:00).

Then:

- **`GET /today?at=2027-01-03T10:00`**: the example trip, `nextAppointment` "Almoço de despedida".
- **`at=2027-01-03T12:31`**: Recife, `in_progress`, `nextAppointment` "Voo SSA → REC".
- **Add to Recife an appointment from `2027-01-03T11:30` to `2027-01-03T12:00`**: `400 APPT-005`, since it overlaps the Pousada. **From `12:00` to `12:20`**: `201`.
- **Change "Almoço de despedida" to `14:30`–`15:30`**: `400 APPT-005`.
- **Add to Recife an appointment from `2027-01-03T13:45` to `14:15`, then `PATCH /trips/$RECIFE` with `{"timeZone":"America/Noronha"}`**: `400 TRIP-006`, and Recife keeps `America/Recife`.

## 7. The advisory lock

This checks that itinerary writes wait for each other (research R5). Open a `psql` session and hold the lock, using the value of `ITINERARY_WRITE_LOCK` from `src/common/database/itinerary-lock.ts`:

```bash
docker compose exec postgres psql -U itinerary -d itinerary
```

```sql
BEGIN;
SELECT pg_advisory_xact_lock(<ITINERARY_WRITE_LOCK>);
```

While the transaction is open:

- **`POST /trips`**, **`PATCH /trips/$TRIP`**, **`POST /trips/$TRIP/appointments`** and **`PATCH`** of an appointment each hang.
- **`GET /today`**, **`GET /trips/$TRIP`**, and the deletes answer at once.

Run `COMMIT;` in `psql`, and the waiting requests complete with their usual answers.

Two requests that would conflict, such as two overlapping trips sent while the lock is held, then complete one after the other: one `201`, then one `400 TRIP-005`.
