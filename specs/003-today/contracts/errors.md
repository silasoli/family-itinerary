# Contract: new refusals

This feature adds three entries to the app-wide catalog ([the trips feature's errors contract](../../001-trips/contracts/errors.md), extended by [the appointments feature's](../../002-appointments/contracts/errors.md)). The error body, the fallback ids, and the rule that every refusal carries a catalog id and a Portuguese message are unchanged.

## Catalog additions

| Id         | HTTP | When                                                                                 | Message                                                                                                                        | Catalog                                           |
| ---------- | ---- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| `TRIP-005` | 400  | Trip create or date edit: the dates would conflict with another trip's               | "Já existe uma viagem nessas datas. Só pode haver uma viagem por vez, e uma só pode começar no dia em que a outra termina."    | `TRIP_ERRORS.DATES_CONFLICT`, new                 |
| `TRIP-006` | 400  | Trip zone edit: an appointment of the trip would overlap in time one of another trip | "No novo fuso, um compromisso desta viagem cruzaria o horário de um compromisso de outra viagem. Mude esse compromisso antes." | `TRIP_ERRORS.APPOINTMENTS_CROSS_IN_NEW_ZONE`, new |
| `APPT-005` | 400  | Appointment add or edit: it would overlap in time an appointment of another trip     | "Esse horário cruza com um compromisso de outra viagem. Escolha outro horário."                                                | `APPOINTMENT_ERRORS.CROSSES_OTHER_TRIP`, new      |

`VAL-001` gains the messages of the `at` query parameter of `GET /today` ([data-model.md](../data-model.md)):

- "Data inválida. Use AAAA-MM-DD ou AAAA-MM-DDTHH:MM."
- "A data deve estar entre 2000 e 2099."
- the existing "O campo `<name>` não é permitido." for any other query parameter.

## Order of checks

The general order is unchanged: reading the body, the guard, the pipe, then the service. In the service:

- **`GET /today`**: no check after the pipe. Every outcome is a `200`.
- **trip create**:
  1. `TRIP-002`;
  2. `TRIP-005`.
- **trip edit**:
  1. `TRIP-001`;
  2. `TRIP-002`;
  3. `TRIP-003`;
  4. `TRIP-004`;
  5. `TRIP-005`, when a date changes;
  6. `TRIP-006`, when the zone changes.
- **appointment add and edit**:
  1. `TRIP-001`;
  2. `APPT-001`, on edit;
  3. `APPT-004`;
  4. `APPT-002`;
  5. `APPT-003`;
  6. `APPT-005`.
