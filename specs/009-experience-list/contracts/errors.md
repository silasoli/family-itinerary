# Contract: new refusals

One catalog, `EXPERIENCE_ERRORS` in `itinerary-api/src/experiences/constants/experiences.errors.ts`, joins the app-wide catalog ([trips](../../001-trips/contracts/errors.md), [appointments](../../002-appointments/contracts/errors.md)). The error body and the fallback ids do not change.

| Id | HTTP | When | Message | Catalog |
| --- | --- | --- | --- | --- |
| `EXP-001` | 404 | `GET`, `PATCH` or `DELETE /experiences/:id`: no experience with this id, malformed or deleted | "Experiência não encontrada." | `EXPERIENCE_ERRORS.NOT_FOUND` |

`VAL-001` gains the messages of the fields:

- "Informe o título da experiência.", "O título deve ser um texto.", "O título pode ter até 100 caracteres.", "O título deve ter uma linha só."
- "O lugar deve ser um texto.", "O lugar pode ter até 100 caracteres.", "O lugar deve ter uma linha só."
- "O link deve ser um texto.", "O link pode ter até 2000 caracteres.", "O link deve começar com http:// ou https://."
- "A observação deve ser um texto.", "A observação pode ter até 1000 caracteres."
- "Informe se a família já foi.", "O campo já fomos deve ser verdadeiro ou falso." (`visited` null or not a boolean)
- the existing "O campo `<name>` não é permitido." for any other field.

## Order of checks

1. `AUTH-003` (guard);
2. `VAL-001` (pipe), every problem of the body in one refusal;
3. `EXP-001` (service).
