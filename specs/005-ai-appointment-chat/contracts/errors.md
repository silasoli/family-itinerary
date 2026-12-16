# Contract: errors of the chat

**Feature**: [spec.md](../spec.md) | **Endpoint**: [chat-api.md](./chat-api.md)

## New

| Id         | Status | Message (pt-BR)                                              | When                                                                                                                                       |
| ---------- | ------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `CHAT-001` | 503    | "Não consegui responder agora. Tente de novo daqui a pouco." | `OPENAI_API_KEY` empty; network error; no answer in 15 s; any OpenAI error (429 with or without `insufficient_quota`, 401, 403, 400, 5xx…) |

Prebuilt in `CHAT_ERRORS.UNAVAILABLE` (`src/chat/constants/chat.errors.ts`), thrown as is, never built ad hoc (CLAUDE.md).

An answer of the provider that is empty or cut is **not** a refusal: the chat answers 200 with the fixed text "Não consegui entender a pergunta…" (FR-008).

The forecast has no error of its own: without it, the chat answers as usual (FR-023). A refused search is not a refusal either: the chat answers with the fixed text (FR-025).

## New `VAL-001` messages

| Field     | Problem                                    | Message                                   |
| --------- | ------------------------------------------ | ----------------------------------------- |
| `message` | missing, null, empty, whitespace, not text | "Escreva uma mensagem."                   |
| `message` | over 500 characters after trimming         | "A mensagem pode ter até 500 caracteres." |
| any other | sent                                       | "O campo X não é permitido." (existing)   |

`stopAtFirstError` keeps one message per field; every field's problem comes in one refusal.

## Reused as they are

| Id         | Status | Message                                                    |
| ---------- | ------ | ---------------------------------------------------------- |
| `REQ-001`  | 429    | "Muitas requisições. Aguarde um minuto e tente novamente." |
| `AUTH-003` | 401    | "Sessão inválida. Entre de novo."                          |
| `TRIP-001` | 404    | "Viagem não encontrada."                                   |

## Order of checks

1. `REQ-001`: the global `ThrottlerGuard`, with the chat's limit (10 per minute per IP address).
2. `AUTH-003`: `AuthJwtGuard`.
3. `VAL-001`: the global `ValidationPipe`.
4. `TRIP-001`: `TripsService.findOne`, before the AI is called.
5. `CHAT-001`: the key, then the call to the AI, then the search.
