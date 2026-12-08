# Contract: errors of the chat

**Feature**: [spec.md](../spec.md) | **Endpoint**: [chat-api.md](./chat-api.md)

## New

| Id         | Status | Message (pt-BR)                                                                                    | When                                                                                                         |
| ---------- | ------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `CHAT-001` | 503    | "Não consegui responder agora. Tente de novo daqui a pouco ou crie o compromisso pelo formulário." | `AI_API_KEY` empty; network error; no answer in 15 s; any provider status but 200 (429, 498, 401, 403, 5xx…) |

Prebuilt in `CHAT_ERRORS.UNAVAILABLE` (`src/chat/constants/chat.errors.ts`), thrown as is, never built ad hoc (CLAUDE.md).

An answer of the provider that is 200 but unusable is **not** a refusal: the chat answers 200 with the fixed text "Não entendi direito…" and no proposal (FR-011a).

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
5. `CHAT-001`: the key, then the call to the AI.

The refusals of saving a proposal are those of `POST /trips/{id}/appointments` (features #4 and #5), unchanged.
