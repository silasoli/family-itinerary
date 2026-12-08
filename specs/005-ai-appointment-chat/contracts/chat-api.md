# Contract: `POST /trips/{id}/chat`

**Feature**: [spec.md](../spec.md) | **Data model**: [data-model.md](../data-model.md)

Reads one message of the family and answers a proposal or a fixed message. Writes nothing (FR-006). The proposal is saved only by the usual `POST /trips/{tripId}/appointments` (feature #4), sent by the app.

## Request

```http
POST /trips/3f0c…/chat
Authorization: Bearer <token>
Content-Type: application/json

{ "message": "jantar amanhã às 20h no restaurante Amado" }
```

| Part            | Rules                                                                        |
| --------------- | ---------------------------------------------------------------------------- |
| `Authorization` | a valid session token, as every endpoint but login and health (`AUTH-003`)   |
| `id`            | the trip's id; malformed or unknown → `TRIP-001`                             |
| `message`       | required, trimmed, 1 to 500 characters; nothing else in the body (`VAL-001`) |

## Answers

Every answer is JSON and carries `Cache-Control: no-store`.

### 200: a proposal

Now 2026-12-19T15:00 at the destination, the spec's example trip.

```json
{
  "message": "Confira o compromisso e toque em Salvar.",
  "proposal": {
    "type": "meal_or_tour",
    "title": "Jantar no Restaurante Amado",
    "start": "2026-12-20T20:00",
    "end": "2026-12-20T21:00",
    "place": "Restaurante Amado"
  },
  "timeZone": "America/Bahia"
}
```

The app sends `proposal`, as it came, as the body of `POST /trips/{id}/appointments` when the family taps "Salvar", or fills the usual form with it for "Mudar algo".

### 200: a message, no proposal

```json
{
  "message": "Faltou a hora. Escreva o compromisso de novo, com a hora.",
  "proposal": null,
  "timeZone": "America/Bahia"
}
```

`message` is one of the fixed texts of [data-model.md](../data-model.md), "Fixed texts": something missing (FR-010), outside the trip or crossing another trip (FR-009), not one new appointment (FR-008), or not understood (FR-009, FR-011a).

### Refusals

The usual error body, `{ "id": "...", "message": "..." }`, in this order (FR-015):

| Status | Id         | When                                                                                      |
| ------ | ---------- | ----------------------------------------------------------------------------------------- |
| 429    | `REQ-001`  | more than 10 chat requests in a minute from the same IP address                           |
| 401    | `AUTH-003` | no token, or a malformed, expired or invalid one                                          |
| 400    | `VAL-001`  | `message` missing, empty, whitespace only, too long, not a text; another field            |
| 404    | `TRIP-001` | no trip with this id, a malformed id included                                             |
| 503    | `CHAT-001` | the AI is not configured, unreachable, over its quota, failing, or slower than 15 seconds |

See [errors.md](./errors.md) for the messages.

## Swagger

Tag `Trips`, bearer auth, the request and answer DTOs with examples, and one response per status above. The description says that nothing is saved and that the proposal is the body of the request to add an appointment.

## Compatibility

A new endpoint: nothing existing changes (Principle V). The conversation of User Story 2 (post-trip) would add an optional field to the body; the answer would keep its three fields.
