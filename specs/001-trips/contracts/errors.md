# Contract: errors, app-wide

This feature makes every refusal of the API carry a catalog id and a message in Brazilian Portuguese (FR-014, FR-017, SC-007). The rule covers the login endpoints and the shared errors too.

## Body

Every error answers with the existing body of `AllExceptionsFilter`. `message` is always a list.

```json
{
  "timestamp": "2026-12-05T18:20:11.512Z",
  "path": "/trips",
  "error": {
    "id": "VAL-001",
    "message": [
      "Informe o nome da viagem.",
      "Fuso horário inválido. Use um fuso do Brasil, como America/Sao_Paulo."
    ]
  }
}
```

The app relies on `error.id`. The text of `error.message` is meant to be shown as it is, and may be reworded without changing the id.

## Catalog

| Id          | HTTP    | When                                                                        | Message                                                         | Catalog                                                                         |
| ----------- | ------- | --------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `AUTH-001`  | 401     | Login: wrong or expired code, or an address not on the list                 | "Não foi possível entrar. Confira o e-mail e o código."         | `AUTH_ERRORS.INVALID_LOGIN` (unchanged)                                         |
| `AUTH-002`  | 401     | Login: too many attempts                                                    | "Muitas tentativas. Peça um novo código."                       | `AUTH_ERRORS.TOO_MANY_ATTEMPTS` (unchanged)                                     |
| `AUTH-003`  | 401     | Any guarded endpoint: no token, or a malformed, expired or subject-less one | "Sessão inválida. Entre de novo."                               | `AUTH_ERRORS.INVALID_SESSION`, renamed from `MISSING_SUBJECT`, same id and text |
| `VAL-001`   | 400     | Any endpoint: missing, invalid or unknown fields, all listed                | one message per problem (see [data-model.md](../data-model.md)) | `COMMON_ERRORS.INVALID_FIELDS(messages)`, new                                   |
| `TRIP-001`  | 404     | Trip not found, malformed id included                                       | "Viagem não encontrada."                                        | `TRIP_ERRORS.NOT_FOUND`, new                                                    |
| `TRIP-002`  | 400     | End date before start date                                                  | "A data de fim não pode ser antes da data de início."           | `TRIP_ERRORS.END_BEFORE_START`, new                                             |
| `REQ-001`   | 429     | Rate limit exceeded                                                         | "Muitas requisições. Aguarde um minuto e tente novamente."      | `COMMON_ERRORS.TOO_MANY_REQUESTS`, new                                          |
| `REQ-002`   | 404     | Unknown route                                                               | "Endereço não encontrado."                                      | `COMMON_ERRORS.ROUTE_NOT_FOUND`, new                                            |
| `REQ-003`   | 4xx     | Any other request error without an id, such as malformed JSON               | "Requisição inválida."                                          | `COMMON_ERRORS.BAD_REQUEST`, new                                                |
| `SRV-003`   | 500     | Unexpected error                                                            | "Erro interno no servidor."                                     | `SERVER_ERRORS.UNEXPECTED`, new                                                 |
| `DB-<code>` | 409/500 | Database errors not handled by a service                                    | already in Portuguese                                           | `TypeormExceptionFilter` (unchanged)                                            |

**How the fallback ids are applied**:

- `AllExceptionsFilter` adds `REQ-001`, `REQ-002`, `REQ-003` or `SRV-003` only to errors that reach it without an `id`. The HTTP status is kept, and the original error is logged.
- A violation of `CHK_trips_end_not_before_start` never reaches `TypeormExceptionFilter`: `TripsService` turns it into `TRIP-002`.

## Order of checks

For any request:

0. **Reading the body**: `REQ-003` (400 for malformed JSON, 413 over the size limit), before any guard, because Express parses the body first.
1. **The guard**: `AUTH-003` on guarded routes.
2. **The global validation pipe**: `VAL-001`, with every field problem at once.
3. **The service**:
   - on trips, `TRIP-001`, then `TRIP-002`;
   - on login, `AUTH-001` or `AUTH-002`.
