# Contract: `/experiences`

Every route needs `Authorization: Bearer <token>`; without a valid one, `401 AUTH-003`. Refusals use the app-wide error body (`{ timestamp, path, error: { id, message: string[] } }`, [errors.md](./errors.md)). Unknown body fields are refused with `VAL-001`.

## The experience

```json
{
  "id": "6f1c…",
  "title": "Fondue no Chez Pierre",
  "place": "Gramado",
  "link": "https://chezpierre.com.br",
  "notes": "Reservar antes.",
  "visited": false,
  "createdAt": "2026-12-17T21:04:11.000Z",
  "updatedAt": "2026-12-17T21:04:11.000Z"
}
```

`place`, `link` and `notes` are `null` when empty.

## `GET /experiences`

`200`, an array of experiences in the order of [data-model.md](../data-model.md). Empty list: `[]`.

## `POST /experiences`

Body: `title` (required), `place`, `link`, `notes` (optional, `null` or blank means empty), `visited` (optional boolean, `false` when absent). `201` with the experience. `400 VAL-001` with every problem.

## `GET /experiences/:id`

`200` with the experience. `404 EXP-001` for an unknown or malformed id.

## `PATCH /experiences/:id`

Body: any of the five fields; an absent one keeps its value. `title` or `visited` sent as `null`, empty or blank is refused as missing; `place`, `link` or `notes` sent as `null` or blank is cleared. `{ "visited": true }` alone is the mark of the list. `200` with the experience; with nothing changed, returned as it was, `updatedAt` included. `400 VAL-001` first, then `404 EXP-001`.

## `DELETE /experiences/:id`

`204`. `404 EXP-001` for an unknown or malformed id, an already deleted one included.
