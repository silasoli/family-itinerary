# Quickstart: validating Trips locally

How to check that the feature works, end to end, on your machine. Everything here is local: the Docker Postgres and the API running with `npm run start:dev`. The endpoints are described in [contracts/trips-api.md](./contracts/trips-api.md) and the refusals in [contracts/errors.md](./contracts/errors.md).

## 1. Prerequisites

```bash
docker compose up -d     # local Postgres
npm run migration:run    # applies InitSchema and CreateTrips
npm run start:dev        # API on PORT (3000 below)
```

Check that the migration created the table and its constraint:

```bash
docker compose exec -T postgres psql -U itinerary -d itinerary -c '\d trips'
```

Expected:

- columns `id`, `name`, `destination`, `startDate` (`date`), `endDate` (`date`), `timeZone`, `createdAt` and `updatedAt` (`timestamp with time zone`);
- the constraint `CHK_trips_end_not_before_start`.

## 2. Automated checks

```bash
npm run test:unit       # includes the trips, validation, filter and guard tests
npm run lint:check
npm run format:check
npm run build
```

All must pass. The unit tests cover every acceptance scenario of the spec without a database.

## 3. A session token

Log in with an address in `ALLOWED_EMAILS` (`POST /session/otp`, then `POST /session/login`), and keep `accessToken`:

```bash
API=http://localhost:3000
TOKEN=<accessToken>
AUTH="Authorization: Bearer $TOKEN"
```

If no SMTP server is configured locally, sign a short-lived token with the `JWT_SECRET` the API runs with. Trips do not reference users, so any UUID works as the subject:

```bash
TOKEN=$(node -e "require('dotenv').config(); console.log(require('jsonwebtoken').sign({ sub: '00000000-0000-4000-8000-000000000001', email: 'familia@example.com' }, process.env.JWT_SECRET, { expiresIn: '1h' }))")
```

## 4. Scenarios

Each line is a check from the spec, and the expected answer.

### Register (User Story 1)

```bash
curl -s -X POST $API/trips -H "$AUTH" -H 'Content-Type: application/json' \
  -d '{"name":"  Férias de dezembro ","destination":"Salvador","startDate":"2026-12-17","endDate":"2027-01-03","timeZone":"america/bahia"}'
```

- **201**: `name` comes back as "Férias de dezembro", without the spaces around it, and `timeZone` as `America/Bahia`.
- **Same body without the header**: `401 AUTH-003`.
- **`"endDate":"2026-12-16"`**: `400 TRIP-002`.
- **`"timeZone":"-03:00"`, `"BRT"`, `"Europe/Lisbon"` or `"Brazil/East"`**: `400 VAL-001`, "Fuso horário inválido…".
- **`"timeZone":"AMERICA/MANAUS"`**: 201 with `America/Manaus`.
- **`"name":null` together with `"timeZone":"x"`**: `400 VAL-001` with both messages.
- **`"startDate":"2027-02-30"` or `"1999-12-31"`**: `400 VAL-001`, with the invalid-date or the year-window message.
- **An extra `"cidade":"x"`**: `400 VAL-001`, "O campo cidade não é permitido.".

### List and open (User Story 2)

```bash
curl -s $API/trips -H "$AUTH"
curl -s $API/trips/<id> -H "$AUTH"
curl -s $API/trips/not-a-uuid -H "$AUTH"
```

- **The list**: ordered by start date. With two trips on the same dates named "Zurique" and "Ávila", "Ávila" comes first.
- **Opening a trip**: its five details and `timeZone`.
- **A malformed or unknown id**: `404 TRIP-001`.

### Correct (User Story 3)

```bash
curl -s -X PATCH $API/trips/<id> -H "$AUTH" -H 'Content-Type: application/json' -d '{"name":"Natal em Salvador"}'
curl -s -X PATCH $API/trips/<id> -H "$AUTH" -H 'Content-Type: application/json' -d '{}'
curl -s -X PATCH $API/trips/<id> -H "$AUTH" -H 'Content-Type: application/json' -d '{"startDate":"2027-01-05"}'
curl -s -X PATCH $API/trips/<id> -H "$AUTH" -H 'Content-Type: application/json' -d '{"name":null}'
```

- **The first**: 200 with the new name, the other details as before, and a new `updatedAt`.
- **The second**: 200, and `updatedAt` is unchanged.
- **The third**: `400 TRIP-002`, and nothing changes.
- **The fourth**: `400 VAL-001`, "Informe o nome da viagem.".

### Delete (User Story 4)

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE $API/trips/<id> -H "$AUTH"
```

- **The first call**: `204`.
- **The same call again**: `404 TRIP-001`, and the trip is gone from the list.

### Errors outside trips (FR-017)

- **`GET /nao-existe`**: `404 REQ-002`.
- **A POST with malformed JSON**: `400 REQ-003`.
- **`POST /session/login` with an extra field**: `400 VAL-001`, in Portuguese.

## 5. The database guarantee

Check that the constraint refuses what two racing edits could write:

```bash
docker compose exec -T postgres psql -U itinerary -d itinerary \
  -c "update trips set \"endDate\" = \"startDate\" - 1 where id = '<id>'"
```

Expected: `violates check constraint "CHK_trips_end_not_before_start"`.

## 6. Clean up

```bash
docker compose exec -T postgres psql -U itinerary -d itinerary -c 'delete from trips'
```
