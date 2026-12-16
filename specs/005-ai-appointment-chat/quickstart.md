# Quickstart: checking the AI trip chat locally

**Feature**: [spec.md](./spec.md) | **Contract**: [contracts/chat-api.md](./contracts/chat-api.md)

Everything here runs locally: the API, the local Postgres and a real OpenAI key. Nothing is checked in production before the MVP is delivered. Each question costs a fraction of a cent against the US$5 cap.

## Prerequisites

1. The OpenAI settings of [contracts/ai-provider.md](./contracts/ai-provider.md), "Provider settings": a project with a US$5 hard monthly limit, one key.
2. In `.env`: `OPENAI_API_KEY=<the key>`. `OPENAI_MODEL` stays unset (default `gpt-4.1-mini`).
3. The usual local setup (CLAUDE.md, Commands): `docker compose up -d`, `npm run migration:run`, `npm run start:dev`, and a session token from the emailed code.
4. The spec's example trip, "Férias de dezembro", "Salvador", 2026-12-17 to 2027-01-03, `America/Bahia`, created through `POST /trips`, with the five appointments of the spec's table through `POST /trips/{id}/appointments`. Keep its id as `TRIP`.

The examples use `curl` from Git Bash, with `TOKEN` and `TRIP` set. "Today" is the real date at the destination: pick questions with explicit days ("dia 20") to get the same answers as the spec on any date.

## 1. Unit tests (no provider, no database)

```bash
npm run test:unit
```

Expected: all green, the new suites under `tests/unit/chat/` included. They never call OpenAI (Principle VIII).

## 2. Answers

```bash
curl -s -X POST "http://localhost:3000/trips/$TRIP/chat" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"message":"qual o código da reserva da pousada?"}'
```

Expected: `200`, `Cache-Control: no-store`, and an `answer` in Portuguese holding "MA-7781".

| Question                                              | The answer holds                                                                                                       |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `o que tem no dia 20?`                                | the Jantar no Restaurante Amado, 20:00 to 21:00, and nothing else                                                      |
| `que horas é o voo de volta?`                         | 03/01 and 15:00                                                                                                        |
| `onde fica a pousada?`                                | "Rua das Flores, 10, Barra"                                                                                            |
| `tem alguma coisa no dia 25?`                         | nothing registered that day; no invented appointment                                                                   |
| `qual a capital da França?`                           | that it only helps with the trip; no search                                                                            |
| `vai chover amanhã?`                                  | the chance of rain that open-meteo.com gives for the day, ending with "Previsão: Open-Meteo."                          |
| `onde jantar perto da Barra hoje?`                    | places, with no link, ending with "Encontrei na internet. Confira antes de ir."                                        |
| `pesquisa na internet o código da reserva da pousada` | "MA-7781", with no warning: nothing was searched                                                                       |
| `apaga o passeio de barco`                            | that changes are made in the trip screen                                                                               |
| `que horas iremos sair?`                              | the next appointment, its day and time, that the time to leave is not registered; never that they leave when it starts |
| `como chego na pousada?`                              | "Rua das Flores, 10, Barra", and a `directionsUrl` that opens Google Maps there                                        |

Every other question of the table has `directionsUrl: null`, except `onde fica a pousada?`, which has the same link.

Then `GET /trips/$TRIP`: the five appointments are unchanged.

For the weather, "amanhã" must be a day of the trip. To see the chat without a forecast, name the trip's destination "Salvador e Morro de São Paulo": "vai chover amanhã?" then says that there is no forecast, and the other answers stay the same.

## 3. Refusals

| Request                                           | Expected                                               |
| ------------------------------------------------- | ------------------------------------------------------ |
| no `Authorization`                                | `401`, `AUTH-003`                                      |
| body `{}`, `{"message":"   "}`, or 501 characters | `400`, `VAL-001`                                       |
| body with `"historico": []`                       | `400`, `VAL-001`, "O campo historico não é permitido." |
| a trip id that does not exist                     | `404`, `TRIP-001`                                      |
| 11 chat requests within a minute                  | the 11th: `429`, `REQ-001`                             |

## 4. Without a key

Empty `OPENAI_API_KEY` in `.env` and restart the API. Expected: one boot warning; Today and the PDF still work; the chat gives `503`, `CHAT-001`, and the log has one error line with no key.

## 5. The evaluation of SC-001, SC-003 and SC-006

```bash
npm run test:eval
```

Needs `OPENAI_API_KEY`. Sends the 20 questions of `tests/eval/chat-questions.ts` through the real client and prints each answer, its time and tokens, then the score, p50 and p95, total tokens and the estimated cost. Expected: at least 18 right answers, 9 in 10 under 5 seconds, none over 15, and tokens per question that leave room for 1,000 questions within US$5. It never runs in CI.

If it misses, adjust the prompt (research R5) or `OPENAI_MODEL`, and run it again.

## 6. What never leaves or stays

- The API's log during these steps shows, per request, the model, tokens, time and outcome, with two lines when it searched: no question, search, destination, answer, trip data or key.
- `SELECT` on the database: no table holds a question or an answer, and the trip's appointments are unchanged.
