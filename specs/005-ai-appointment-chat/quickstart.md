# Quickstart: checking the AI chat locally

**Feature**: [spec.md](./spec.md) | **Contract**: [contracts/chat-api.md](./contracts/chat-api.md)

Everything here runs locally: the API, the local Postgres and a real Groq key. Nothing is checked in production before the MVP is delivered.

## Prerequisites

1. The Groq settings of [contracts/ai-provider.md](./contracts/ai-provider.md), "Provider settings": a free organization with no card, Zero Data Retention on, one key.
2. In `.env`: `AI_API_KEY=<the key>`. `AI_MODEL` and `AI_BASE_URL` stay unset (defaults).
3. The usual local setup (CLAUDE.md, Commands): `docker compose up -d`, `npm run migration:run`, `npm run start:dev`, and a session token from the emailed code.
4. The spec's example trip: "Férias de dezembro", "Salvador", 2026-12-17 to 2027-01-03, `America/Bahia`, created through `POST /trips`. Keep its id as `TRIP`.

The examples use `curl` from Git Bash, with `TOKEN` and `TRIP` set. "Today" is the real date at the destination: pick messages with explicit days ("dia 20") to get the same answers as the spec on any date.

## 1. Unit tests (no provider, no database)

```bash
npm run test:unit
```

Expected: all green, the new suites under `tests/unit/chat/` included. They never call Groq (Principle VIII).

## 2. A proposal, then the save

```bash
curl -s -X POST "http://localhost:3000/trips/$TRIP/chat" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"message":"jantar dia 20 às 20h no restaurante Amado"}'
```

Expected: `200`, `message` "Confira o compromisso e toque em Salvar.", a `proposal` of type `meal_or_tour` from `2026-12-20T20:00` to `2026-12-20T21:00`, place "Restaurante Amado", and `timeZone` `America/Bahia`.

Then check that nothing was saved: `GET /trips/$TRIP` shows no dinner on 2026-12-20. Send the `proposal` as is to `POST /trips/$TRIP/appointments`: `201`, and the trip view now lists it.

## 3. Fixed messages, no proposal

| Message                                                                        | Expected `message`                                                                                                       |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `jantar dia 21 no Amado`                                                       | "Faltou a hora. Escreva o compromisso de novo, com a hora."                                                              |
| `pousada Mar Azul dia 28`                                                      | "Faltou o último dia da hospedagem. Escreva de novo, com o primeiro e o último dia."                                     |
| `pousada Mar Azul do dia 28 ao dia 30`                                         | a proposal, lodging, `2026-12-28T14:00` to `2026-12-30T12:00`                                                            |
| `jantar dia 10 de janeiro às 20h`                                              | "Esse dia fica fora da viagem, que vai de 17/12/2026 a 03/01/2027. Escreva o compromisso de novo, com um dia da viagem." |
| `apaga o jantar de amanhã`                                                     | "Eu só crio um compromisso novo de cada vez. Para ver, mudar ou apagar compromissos, use a tela da viagem."              |
| `passeio de barco dia 21 das 9h às 13h, reserva BB-552, site www.barco.com.br` | a proposal with `bookingCode` "BB-552" and `link` "https://www.barco.com.br"                                             |

## 4. Refusals

| Request                                           | Expected                                                                       |
| ------------------------------------------------- | ------------------------------------------------------------------------------ |
| no `Authorization`                                | `401`, `AUTH-003`                                                              |
| body `{}`, `{"message":"   "}`, or 501 characters | `400`, `VAL-001`                                                               |
| body with `"historico": []`                       | `400`, `VAL-001`, "O campo historico não é permitido."                         |
| a trip id that does not exist                     | `404`, `TRIP-001`                                                              |
| `AI_API_KEY` emptied in `.env`, API restarted     | a boot warning; Today and the PDF still work; the chat gives `503`, `CHAT-001` |
| 11 chat requests within a minute                  | the 11th: `429`, `REQ-001`                                                     |

## 5. The evaluation of SC-001 and SC-003

```bash
npm run test:eval
```

Needs `AI_API_KEY`. Sends the 20 messages of `tests/eval/chat-messages.ts` to Groq through the real client and the API's rules, and prints each result and time. Expected: at least 18 right answers, 9 in 10 under 5 seconds, none over 15. It spends about 20 requests of the free quota. It never runs in CI.

If it misses the score or the times, try `AI_MODEL=openai/gpt-oss-20b`, or adjust the prompt, and run it again (research R1, R10).

## 6. What never leaves or stays

- The API's log during these steps shows no message text, prompt, reading or key: only statuses and error names.
- `SELECT` on the database: no table holds a chat message or proposal, and the trip's appointments changed only through step 2's `POST /trips/$TRIP/appointments`.
