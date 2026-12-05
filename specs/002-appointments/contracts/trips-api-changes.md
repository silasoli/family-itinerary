# Contract: changes to the Trips API

What this feature changes in the endpoints of the trips feature ([its contract](../../001-trips/contracts/trips-api.md)). Every change adds to the contract: no field is renamed or removed (Principle V).

## `GET /trips/:id` — open one trip, now with its days

**200 OK**: the `Trip` object of the trips feature, plus `days`.

```json
{
  "id": "6f1c2b9e-8a4d-4c55-9a3e-2f0b6f2d7a10",
  "name": "Férias de dezembro",
  "destination": "Salvador",
  "startDate": "2026-12-17",
  "endDate": "2026-12-19",
  "timeZone": "America/Bahia",
  "createdAt": "2026-12-05T18:20:11.512Z",
  "updatedAt": "2026-12-05T18:20:11.512Z",
  "days": [
    {
      "date": "2026-12-17",
      "appointments": [
        {
          "id": "…",
          "type": "transport",
          "title": "Voo GRU → SSA",
          "start": "2026-12-17T08:10",
          "end": "2026-12-17T10:35",
          "timeZone": "America/Bahia",
          "…": "…"
        },
        {
          "id": "…",
          "type": "lodging",
          "title": "Pousada do Farol",
          "start": "2026-12-17T14:00",
          "end": "2026-12-19T12:00",
          "timeZone": "America/Bahia",
          "…": "…"
        }
      ]
    },
    {
      "date": "2026-12-18",
      "appointments": [
        {
          "id": "…",
          "type": "lodging",
          "title": "Pousada do Farol",
          "start": "2026-12-17T14:00",
          "end": "2026-12-19T12:00",
          "timeZone": "America/Bahia",
          "…": "…"
        }
      ]
    },
    {
      "date": "2026-12-19",
      "appointments": [
        {
          "id": "…",
          "type": "lodging",
          "title": "Pousada do Farol",
          "start": "2026-12-17T14:00",
          "end": "2026-12-19T12:00",
          "timeZone": "America/Bahia",
          "…": "…"
        }
      ]
    }
  ]
}
```

| Field                 | Type                   | Notes                                                                                                                                                                                                                       |
| --------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `days`                | array                  | One entry per calendar date from `startDate` to `endDate`, in order, even when it has no appointments (FR-011).                                                                                                             |
| `days[].date`         | string `YYYY-MM-DD`    | The date, in the trip's time zone.                                                                                                                                                                                          |
| `days[].appointments` | array of `Appointment` | Every appointment that covers this date, possibly none (FR-012). An appointment that spans several days appears in full on each of them, with its own `start` and `end`. One that ends at `T00:00` does not reach that day. |

Order within a day (FR-013): `start`, then `end`, then `title` in Portuguese alphabetical order (ignoring case and accents), then registration moment.

**Refusals**: unchanged, `401 AUTH-003` and `404 TRIP-001`.

## `GET /trips` — unchanged

The list keeps returning `Trip` objects without `days`.

## `PATCH /trips/:id` — two new refusals

The body and the rules of the trips feature stay as they are. Two refusals are added after `TRIP-002`, so the order is:

1. `401 AUTH-003`;
2. `400 VAL-001`;
3. `404 TRIP-001`;
4. `400 TRIP-002`;
5. `400 TRIP-003`: the time zone changes, and the start or the end of an appointment does not exist in the new zone (daylight saving);
6. `400 TRIP-004`: a date changes, and an appointment would fall outside the new dates.

A change of the time zone that passes keeps every appointment's `start` and `end` as they were, now read in the new zone.

## `DELETE /trips/:id` — now deletes the appointments too

**204 No Content**: the trip and all its appointments are gone for good (FR-019). The refusals are unchanged.
