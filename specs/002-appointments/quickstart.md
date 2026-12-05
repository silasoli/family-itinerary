# Quickstart: validating appointments locally

How to check that the feature works, end to end, on your machine. Everything here is local: the Docker Postgres and the API running with `npm run start:dev`. The endpoints are in [contracts/appointments-api.md](./contracts/appointments-api.md) and [contracts/trips-api-changes.md](./contracts/trips-api-changes.md), and the refusals in [contracts/errors.md](./contracts/errors.md).

## 1. Prerequisites

```bash
docker compose up -d     # local Postgres
npm run migration:run    # applies InitSchema, CreateTrips and CreateAppointments
npm run start:dev        # API on PORT (3000 below)
```

Check that the migration created the table, its foreign key, its index and its constraint:

```bash
docker compose exec -T postgres psql -U itinerary -d itinerary -c '\d appointments'
```

Expected:

- the columns of [data-model.md](./data-model.md): `startDate` and `endDate` as `date`, `startTime` and `endTime` as `time(0) without time zone`, and `createdAt` and `updatedAt` as `timestamp with time zone`;
- an index on `"tripId"`;
- the check `CHK_appointments_end_after_start`;
- a foreign key to `trips(id)` with `ON DELETE CASCADE`.

Then check that the migration reverts and applies again, and that a second generate finds nothing left to change:

```bash
npm run migration:revert && npm run migration:run
npm run migration generate Nothing   # expected: "No changes in database schema were found"
```

## 2. Automated checks

```bash
npm run test:unit
npm run lint:check
npm run format:check
npm run build
```

All must pass. The unit tests cover every acceptance scenario of the spec without a database.

## 3. A session token and a trip

Get a token as in the trips feature's [quickstart](../001-trips/quickstart.md), section 3, then:

```bash
API=http://localhost:3000
AUTH="Authorization: Bearer $TOKEN"
```

On Windows, Git Bash passes arguments to `curl` in the system code page, which mangles accents. Send every body with accents from a UTF-8 file, with `--data-binary @file.json`.

Register the example trip ("Férias de dezembro", Salvador, 2026-12-17 to 2027-01-03, `America/Bahia`) and keep its `id` as `TRIP`.

## 4. Scenarios

### Add (User Story 1)

```bash
curl -s -X POST $API/trips/$TRIP/appointments -H "$AUTH" -H 'Content-Type: application/json' \
  --data-binary @flight.json
```

with `flight.json`:

```json
{
  "type": "transport",
  "title": "Voo GRU → SSA",
  "start": "2026-12-17T08:10",
  "end": "2026-12-17T10:35",
  "bookingCode": " ABC123 ",
  "notes": ""
}
```

- **201**: `bookingCode` comes back as `ABC123`, `notes`, `place`, `address` and `link` as `null`, and `timeZone` as `America/Bahia`.
- **Lodging from `2026-12-17T14:00` to `2027-01-03T12:00`**: 201.
- **A dinner from `2027-01-03T20:00` to `2027-01-04T00:00`**: 201.
- **`"end"` equal to `"start"`**: `400 APPT-002`.
- **`"start":"2026-12-16T23:00"`, or `"end":"2027-01-04T00:30"`**: `400 APPT-003`.
- **`"type":"voo"`**: `400 VAL-001`, "Tipo de compromisso inválido…".
- **`"start":"2026-12-17T08:10:00-03:00"`, `"2026-12-17 08:10"` or `"2026-12-17T24:00"`**: `400 VAL-001`, "Início inválido…".
- **`"link":"www.pousada.com.br"`**: `400 VAL-001`, "O link deve começar…".
- **`"title":null` together with `"type":"x"`**: `400 VAL-001` with both messages.
- **An extra `"preco":10`**, or `"timeZone"`: `400 VAL-001`, "O campo preco não é permitido.".
- **An unknown or malformed trip id**: `404 TRIP-001`.
- **Without the header**: `401 AUTH-003`.

### See the trip day by day (User Story 2)

```bash
curl -s $API/trips/$TRIP -H "$AUTH"
curl -s $API/trips -H "$AUTH"
```

- **The trip**: its details and 18 `days`, from 2026-12-17 to 2027-01-03, each with its `date`.
  - The lodging appears on every day, from the 17th to 2027-01-03.
  - The dinner appears only on 2027-01-03.
  - Days without anything else show only the lodging.
- **Within a day**: appointments come by start time. The lodging comes first on the days after the 17th.
- **The list**: unchanged, with no `days`.
- **A trip in `America/Manaus`** with an appointment from `2026-12-17T22:30` to `2026-12-17T23:30`: it is on 2026-12-17, at 22:30, whatever `TZ` the API runs with. Check by starting the API with `TZ=Asia/Tokyo npm run start:dev`.

### Correct (User Story 3)

```bash
curl -s -X PATCH $API/trips/$TRIP/appointments/<id> -H "$AUTH" -H 'Content-Type: application/json' -d '{"title":"Voo atrasado"}'
curl -s -X PATCH $API/trips/$TRIP/appointments/<id> -H "$AUTH" -H 'Content-Type: application/json' -d '{}'
curl -s -X PATCH $API/trips/$TRIP/appointments/<id> -H "$AUTH" -H 'Content-Type: application/json' -d '{"end":"2026-12-17T08:00"}'
curl -s -X PATCH $API/trips/$TRIP/appointments/<id> -H "$AUTH" -H 'Content-Type: application/json' -d '{"bookingCode":null}'
curl -s -X PATCH $API/trips/$TRIP/appointments/<id> -H "$AUTH" -H 'Content-Type: application/json' -d '{"title":"  "}'
```

- **The first**: 200 with the new title, the rest as before, and a new `updatedAt`.
- **The second**: 200, and `updatedAt` is unchanged.
- **The third**: `400 APPT-002`, and nothing changes.
- **The fourth**: 200 with `bookingCode` set to `null`.
- **The fifth**: `400 VAL-001`, "Informe o título do compromisso.".
- **The id of an appointment of another trip**: `404 APPT-001`.

### Delete (User Story 4)

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE $API/trips/$TRIP/appointments/<id> -H "$AUTH"
```

- **The first call**: `204`, and the appointment no longer appears in the trip's days.
- **The same call again**: `404 APPT-001`.

### Keep a trip and its appointments together (User Story 5)

```bash
curl -s -X PATCH $API/trips/$TRIP -H "$AUTH" -H 'Content-Type: application/json' -d '{"timeZone":"America/Manaus"}'
curl -s -X PATCH $API/trips/$TRIP -H "$AUTH" -H 'Content-Type: application/json' -d '{"endDate":"2026-12-31"}'
curl -s -X PATCH $API/trips/$TRIP -H "$AUTH" -H 'Content-Type: application/json' -d '{"endDate":"2027-01-05"}'
```

- **The first**: 200. Opening the trip shows every appointment with the same `start` and `end`, now with `timeZone` `America/Manaus`.
- **The second**: `400 TRIP-004`, because the lodging and the dinner end after 2026-12-31. Nothing changes.
- **The third**: 200 (extending the trip).
- **Daylight saving**: register a trip from 2018-11-01 to 2018-11-10 in `America/Bahia`.
  - Add an appointment from `2018-11-04T00:30` to `2018-11-04T02:00`: 201.
  - Change the trip's zone to `America/Sao_Paulo`: `400 TRIP-003`.
  - Add the same appointment to a trip in `America/Sao_Paulo`: `400 APPT-004`.

Finally, delete the trip and check the cascade:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE $API/trips/$TRIP -H "$AUTH"
docker compose exec -T postgres psql -U itinerary -d itinerary -c "select count(*) from appointments where \"tripId\" = '$TRIP'"
```

Expected: `204`, then `0`.

## 5. The database guarantees

**The check**: it refuses what two racing edits could write:

```bash
docker compose exec -T postgres psql -U itinerary -d itinerary \
  -c "update appointments set \"endDate\" = \"startDate\", \"endTime\" = \"startTime\" where id = '<id>'"
```

Expected: `violates check constraint "CHK_appointments_end_after_start"`.

**The lock**: a trip edit waits for an appointment write on the same trip.

1. In one `psql` session (`docker compose exec postgres psql -U itinerary -d itinerary`), hold the lock an appointment write takes:

   ```sql
   begin;
   select id from trips where id = '<trip id>' for share;
   ```

2. In another terminal, shrink the trip's dates with `PATCH /trips/<trip id>`. The request waits.
3. Back in `psql`, add an appointment on the last day the edit would remove, then `commit`.
4. The `PATCH` now answers `400 TRIP-004`: it saw the appointment saved while it waited.

## 6. Clean up

```bash
docker compose exec -T postgres psql -U itinerary -d itinerary -c 'delete from trips'
```

The cascade deletes the appointments too.
