# Contract: `POST /trips/{id}/chat`

**Feature**: [spec.md](../spec.md) | **Data model**: [data-model.md](../data-model.md)

Answers one question of the family about a trip, from its appointments. Reads only: writes nothing (FR-005).

## Request

```http
POST /trips/3f0c…/chat
Authorization: Bearer <token>
Content-Type: application/json

{ "message": "o que temos amanhã?" }
```

| Part            | Rules                                                                        |
| --------------- | ---------------------------------------------------------------------------- |
| `Authorization` | a valid session token, as every endpoint but login and health (`AUTH-003`)   |
| `id`            | the trip's id; malformed or unknown → `TRIP-001`                             |
| `message`       | required, trimmed, 1 to 500 characters; nothing else in the body (`VAL-001`) |

## Answers

Every answer is JSON and carries `Cache-Control: no-store`.

### 200: an answer

Now 2026-12-19T15:00 at the destination, the spec's example trip.

```json
{
  "answer": "Amanhã, domingo (20/12), tem o Jantar no Restaurante Amado, das 20:00 às 21:00.",
  "directionsUrl": null
}
```

### 200: an answer with the way

Now 2026-12-21T07:30, the question "que horas iremos sair?".

```json
{
  "answer": "O próximo compromisso é o Passeio de barco, hoje às 09:00, no Terminal Náutico. A hora de sair não está registrada.",
  "directionsUrl": "https://www.google.com/maps/dir/?api=1&destination=Terminal+N%C3%A1utico%2C+Salvador&travelmode=driving"
}
```

`directionsUrl` is always present, `null` when the question is not about going somewhere or the appointment has no address and no place (FR-020).

### 200: not understood

```json
{
  "answer": "Não consegui entender a pergunta. Tente perguntar de outro jeito, por exemplo: o que temos amanhã?",
  "directionsUrl": null
}
```

When the AI's answer is empty or was cut (FR-008).

### Refusals

The usual error body, `{ "id": "...", "message": "..." }`, in this order (FR-013):

| Status | Id         | When                                                                                                       |
| ------ | ---------- | ---------------------------------------------------------------------------------------------------------- |
| 429    | `REQ-001`  | more than 10 chat requests in a minute from the same IP address                                            |
| 401    | `AUTH-003` | no token, or a malformed, expired or invalid one                                                           |
| 400    | `VAL-001`  | `message` missing, empty, whitespace only, too long, not a text; another field                             |
| 404    | `TRIP-001` | no trip with this id, a malformed id included                                                              |
| 503    | `CHAT-001` | the AI is not configured, unreachable, over its rate or spending limit, failing, or slower than 15 seconds |

See [errors.md](./errors.md) for the messages.

## Swagger

Tag `Trips`, bearer auth, the request and answer DTOs with examples, and one response per status above. The description says that the chat only reads, and that nothing is saved.

## Compatibility

A new endpoint: nothing existing changes (Principle V). An app that does not know `directionsUrl` ignores it, and `answer` makes sense without it. A conversation (post-trip) would add an optional field to the body; the answer would keep `answer`. Creating appointments by message (post-trip) would add optional fields to the answer.
