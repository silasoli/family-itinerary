# Contract: new refusals

This feature adds one catalog, `PDF_ERRORS`, with one entry, to the app-wide catalog ([the trips feature's errors contract](../../001-trips/contracts/errors.md), extended by [the appointments](../../002-appointments/contracts/errors.md) and [Today](../../003-today/contracts/errors.md) features). The error body, the fallback ids, and the rule that every refusal carries a catalog id and a Portuguese message are unchanged. A refusal is always the JSON error body, never a PDF.

## Catalog additions

| Id        | HTTP | When                                                         | Message                                                                         | Catalog                                                                 |
| --------- | ---- | ------------------------------------------------------------ | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `PDF-001` | 400  | `GET /trips/{id}/pdf`: the day is not one of the trip's days | "Esse dia não faz parte da viagem. Escolha um dia entre o início e o fim dela." | `PDF_ERRORS.DAY_NOT_IN_TRIP`, new, in `src/pdf/constants/pdf.errors.ts` |

`VAL-001` gains the messages of the `date` query parameter of `GET /trips/{id}/pdf` ([data-model.md](../data-model.md)):

- "Informe o dia."
- "Data inválida. Use AAAA-MM-DD."
- "A data deve estar entre 2000 e 2099."
- the existing "O campo `<name>` não é permitido." for any other query parameter.

`AUTH-003` and `TRIP-001` are unchanged. A failure while building the PDF is a crash, and `AllExceptionsFilter` answers it with `SRV-003`, as for any other.

## Order of checks

The general order is unchanged: the guard, the pipe, then the service.

- **`GET /trips/{id}/pdf`**:
  1. `AUTH-003` (guard);
  2. `VAL-001` (pipe), every problem of the query in one refusal;
  3. `TRIP-001`, a malformed id, an unknown trip, or one deleted during the request;
  4. `PDF-001`.
- **`GET /trips/{id}`** (trip view): unchanged, `AUTH-003` then `TRIP-001`.
