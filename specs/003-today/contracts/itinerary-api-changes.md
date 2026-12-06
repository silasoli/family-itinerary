# Contract: changes to the trip and appointment endpoints

The rule of one trip at a time, and the rule that appointments of different trips never cross, add refusals to endpoints the app already calls. Nothing is renamed or removed, and the success answers do not change (Principle V). The refusals are listed in [errors.md](./errors.md), and the rules behind them in [data-model.md](../data-model.md).

## `POST /trips` — register a trip

**New refusal**: `400 TRIP-005` when the new trip's dates conflict with another trip's.

- The trips may share only the day of change: the new trip may start on the day another ends, or end on the day another starts.
- Two trips never start on the same day.
- Checked after `VAL-001` and `TRIP-002`.

| Existing trip            | New trip                 | Answer                                 |
| ------------------------ | ------------------------ | -------------------------------------- |
| 2026-12-17 to 2027-01-03 | 2027-01-03 to 2027-01-07 | 201: they share only the day of change |
| 2026-12-17 to 2027-01-03 | 2026-12-10 to 2026-12-17 | 201                                    |
| 2026-12-17 to 2027-01-03 | 2027-01-02 to 2027-01-10 | 400 `TRIP-005`: two shared days        |
| 2026-12-17 to 2027-01-03 | 2026-12-22 to 2026-12-23 | 400 `TRIP-005`: inside the other trip  |
| 2027-01-03 to 2027-01-07 | 2027-01-03 to 2027-01-03 | 400 `TRIP-005`: same start             |

## `PATCH /trips/:id` — correct a trip

**New refusals**, after the existing ones (`VAL-001`, `TRIP-001`, `TRIP-002`, `TRIP-003`, `TRIP-004`):

1. `400 TRIP-005`: the start or the end date changes, and the new dates conflict with another trip's, as on `POST`. An edit that changes neither date is not checked against the other trips.
2. `400 TRIP-006`: the time zone changes, and an appointment of this trip, read in the new zone, would overlap in time an appointment of another trip.

A refused edit changes nothing. An edit that changes nothing still returns the trip unchanged, `updatedAt` included.

## `POST /trips/:tripId/appointments` and `PATCH /trips/:tripId/appointments/:id`

**New refusal**: `400 APPT-005`, when the appointment, as it would be saved, overlaps in time an appointment of another trip.

- It is checked after the existing refusals (`VAL-001`, `TRIP-001`, `APPT-001`, `APPT-004`, `APPT-002`, `APPT-003`).
- The two appointments are compared as moments, each in its own trip's zone. One that ends exactly when the other starts does not overlap it.
- Appointments of the same trip may still overlap.

A refused write saves nothing.

## Unchanged

- `GET /trips`, `GET /trips/:id`, `DELETE /trips/:id` and `DELETE /trips/:tripId/appointments/:id`: no new refusal.
- Deleting a trip frees its dates for a new one.
