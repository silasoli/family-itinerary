# Contract: Today API

The endpoint the family's app calls for its first screen. The response body is JSON. The rules behind each field are in [data-model.md](../data-model.md), and the refusals are in [errors.md](./errors.md).

`GET /today` requires `Authorization: Bearer <JWT>`. Without a valid session the answer is `401 AUTH-003`, before the query is checked or any data is read. The global rate limit applies, as on every endpoint.

## `GET /today` — the first screen

**Query**: one optional parameter, nothing else.

| Parameter | Type                               | Notes                                                                                                                                      |
| --------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `at`      | `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM` | Preview: answer as if the clock at every trip's destination read this. A date alone means `T00:00`. Years 2000–2099. Blank or absent: now. |

Examples: `GET /today`, `GET /today?at=2026-12-20T12:31`, `GET /today?at=2026-12-20`.

**200 OK**: always, with every field present.

### A trip in progress

`GET /today` at 2026-12-20T11:00 in Salvador:

```json
{
  "status": "in_progress",
  "trip": {
    "id": "6f1c2b9e-8a4d-4c55-9a3e-2f0b6f2d7a10",
    "name": "Férias de dezembro",
    "destination": "Salvador",
    "startDate": "2026-12-17",
    "endDate": "2027-01-03",
    "timeZone": "America/Bahia",
    "createdAt": "2026-12-05T18:20:11.512Z",
    "updatedAt": "2026-12-05T18:20:11.512Z"
  },
  "date": "2026-12-20",
  "now": "2026-12-20T11:00",
  "appointments": [
    {
      "title": "Pousada do Farol",
      "start": "2026-12-17T14:00",
      "end": "2027-01-03T12:00",
      "…": "…"
    },
    {
      "title": "Passeio no Pelourinho",
      "start": "2026-12-20T10:00",
      "end": "2026-12-20T12:00",
      "…": "…"
    },
    {
      "title": "Almoço no Mercado Modelo",
      "start": "2026-12-20T12:30",
      "end": "2026-12-20T14:00",
      "…": "…"
    },
    {
      "title": "Jantar na Barra",
      "start": "2026-12-20T20:00",
      "end": "2026-12-20T22:00",
      "…": "…"
    }
  ],
  "nextAppointment": {
    "title": "Almoço no Mercado Modelo",
    "start": "2026-12-20T12:30",
    "end": "2026-12-20T14:00",
    "…": "…"
  }
}
```

Each appointment is the full `Appointment` object of feature #4 ([its contract](../../002-appointments/contracts/appointments-api.md)), `timeZone` included. `…` stands for its other fields.

### A trip yet to start

`GET /today` at 2026-12-15T10:00:

```json
{
  "status": "upcoming",
  "trip": { "name": "Férias de dezembro", "startDate": "2026-12-17", "…": "…" },
  "date": "2026-12-15",
  "now": "2026-12-15T10:00",
  "appointments": [],
  "nextAppointment": {
    "title": "Voo GRU → SSA",
    "start": "2026-12-17T08:10",
    "…": "…"
  }
}
```

### No trip

```json
{
  "status": "none",
  "trip": null,
  "date": null,
  "now": null,
  "appointments": [],
  "nextAppointment": null
}
```

### Fields

| Field             | Type                                    | Notes                                                                                                                                                             |
| ----------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `status`          | `"in_progress"`, `"upcoming"`, `"none"` | Codes, shown by the app in Portuguese.                                                                                                                            |
| `trip`            | Trip object or `null`                   | Same fields as an item of `GET /trips`.                                                                                                                           |
| `date`            | string `YYYY-MM-DD` or `null`           | Today at the trip's destination.                                                                                                                                  |
| `now`             | string `YYYY-MM-DDTHH:MM` or `null`     | The current time at the trip's destination, cut to the minute, or the preview moment. The app compares it with appointment times as text to mark what has passed. |
| `appointments`    | Appointment[]                           | Today's appointments, in the trip view's order. Always an array, empty for `upcoming` and `none`.                                                                 |
| `nextAppointment` | Appointment or `null`                   | The first appointment not yet started. It can be on a later day, and it is also in `appointments` when it falls on today.                                         |

### Refusals

| HTTP | Id         | When                                                                                     |
| ---- | ---------- | ---------------------------------------------------------------------------------------- |
| 401  | `AUTH-003` | No token, or a malformed, expired or invalid one.                                        |
| 400  | `VAL-001`  | `at` is not a valid moment or is out of range, or the query carries any other parameter. |

A moment with no trip in progress, or no trip at all, is never a refusal.
