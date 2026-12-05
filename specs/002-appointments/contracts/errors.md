# Contract: new refusals

This feature adds six entries to the app-wide catalog of the trips feature ([its errors contract](../../001-trips/contracts/errors.md)). The error body, the fallback ids and the rule that every refusal carries a catalog id and a Portuguese message are unchanged.

## Catalog additions

| Id         | HTTP | When                                                                                      | Message                                                                                                            | Catalog                                        |
| ---------- | ---- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| `TRIP-003` | 400  | Trip edit: the new time zone skips the start or the end of an appointment                 | "No novo fuso, o horário de um compromisso não existe por causa do horário de verão. Mude esse compromisso antes." | `TRIP_ERRORS.TIME_MISSING_IN_NEW_ZONE`, new    |
| `TRIP-004` | 400  | Trip edit: the new dates leave an appointment outside                                     | "Há compromissos fora das novas datas. Mude ou apague esses compromissos antes."                                   | `TRIP_ERRORS.APPOINTMENTS_OUTSIDE_DATES`, new  |
| `APPT-001` | 404  | Appointment not found in this trip, a malformed id or another trip's appointment included | "Compromisso não encontrado."                                                                                      | `APPOINTMENT_ERRORS.NOT_FOUND`, new            |
| `APPT-002` | 400  | The end is not after the start                                                            | "O fim do compromisso deve ser depois do início."                                                                  | `APPOINTMENT_ERRORS.END_NOT_AFTER_START`, new  |
| `APPT-003` | 400  | The appointment falls outside the trip's dates                                            | "O compromisso precisa ficar dentro das datas da viagem."                                                          | `APPOINTMENT_ERRORS.OUTSIDE_TRIP`, new         |
| `APPT-004` | 400  | The start or the end does not exist in the trip's time zone (daylight saving)             | "Esse horário não existe no fuso da viagem por causa do horário de verão. Escolha outro."                          | `APPOINTMENT_ERRORS.TIME_MISSING_IN_ZONE`, new |

`VAL-001` gains the appointment field messages listed in [data-model.md](../data-model.md).

A violation of `CHK_appointments_end_after_start` never reaches `TypeormExceptionFilter`: `AppointmentsService` turns it into `APPT-002`.

## Order of checks

The general order (reading the body, the guard, the pipe, then the service) is unchanged. In the service:

- **appointment writes**:
  1. `TRIP-001`;
  2. `APPT-001`, on edit and delete;
  3. `APPT-004`;
  4. `APPT-002`;
  5. `APPT-003`.
- **trip edits**:
  1. `TRIP-001`;
  2. `TRIP-002`;
  3. `TRIP-003`;
  4. `TRIP-004`.
