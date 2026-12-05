# Data Model: Today Screen

Phase 1 of the plan for [spec.md](./spec.md). This feature adds **no table, column, index or constraint** (research R10). It adds one computed object, Today, and two rules on the entities that already exist: `Trip` (feature #3) and `Appointment` (feature #4).

## Today (computed, never stored)

Built at each `GET /today` from the trips, the appointments of the trips in progress (or else of the first trip yet to start), and one reading of the clock (research R1, R2).

| Field             | Type                                  | Rule                                                                                                                            |
| ----------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `status`          | `in_progress` \| `upcoming` \| `none` | The step of FR-004 that chose the trip.                                                                                         |
| `trip`            | Trip or `null`                        | The chosen trip, with the fields of the trip list. `null` when `status` is `none`.                                              |
| `date`            | `YYYY-MM-DD` or `null`                | Today at the trip's destination: the first ten characters of `now`. `null` when `status` is `none`.                             |
| `now`             | `YYYY-MM-DDTHH:MM` or `null`          | The current time at the trip's destination, cut to the minute, or the preview moment. `null` when `status` is `none`.           |
| `appointments`    | Appointment[]                         | For `in_progress`: `appointmentsOn(tripAppointments, date)`, the trip view's day. For `upcoming` and `none`: `[]`.              |
| `nextAppointment` | Appointment or `null`                 | The first of the trip's appointments, in `compareAppointments` order, whose start text is `>= now`. `null` if none, or no trip. |

Appointments carry the fields of feature #4, `timeZone` included.

### A trip's state at a moment

For a trip and a local date `d`, read at its destination, or taken from the preview moment:

```text
d < startDate               → upcoming
startDate <= d <= endDate   → in_progress
d > endDate                 → ended (never returned)
```

The state changes only at 00:00 at the destination. A change of the trip's dates or zone takes effect at the next request.

### Choice of the trip (FR-004)

1. **In progress**: sort by `compareTrips`. Return the first one with a `nextAppointment`. If none has one, return the last.
2. **Upcoming**: otherwise, sort by `compareTrips` and return the first.
3. **None**: otherwise, the status is `none`.

Under FR-013, at most two trips are in progress at the same local date: the one that ends that day and the one that starts it. With different zones, two trips can also both be in progress for up to three hours around midnight, with no shared date. The same rule covers both cases, and also trips that overlapped before this feature.

## The preview moment (query parameter `at`)

| Rule                                                                                                                                                     | Message (pt-BR), in `VAL-001`                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Absent, `""` or whitespace only: Today answers for now.                                                                                                  | —                                                    |
| Exactly `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM`, a real calendar date, hour `00`–`23`, minute `00`–`59`. Seconds, offsets, `Z` and other formats are refused. | "Data inválida. Use AAAA-MM-DD ou AAAA-MM-DDTHH:MM." |
| Year from 2000 to 2099, as trip dates.                                                                                                                   | "A data deve estar entre 2000 e 2099."               |
| Any other query parameter.                                                                                                                               | "O campo `<name>` não é permitido."                  |

A date alone means `T00:00`. The moment is a clock time, read as is in every trip's zone. It is not checked against daylight saving changes (spec edge cases).

## Rule on `Trip`: one trip at a time (FR-013)

With trips `a` and `b`, `a.startDate <= b.startDate`:

```text
conflict(a, b) = a.startDate == b.startDate  OR  a.endDate > b.startDate
```

- Allowed: `a` ends on the day `b` starts (the day of change), or before it.
- Refused: two trips with the same start, including one-day trips, or any second shared date.
- Dates compare as `YYYY-MM-DD` text, whatever the zones.
- **Checked on**:
  - **create**, after `TRIP-002`;
  - **edit**, only when `startDate` or `endDate` changes, after `TRIP-004`.
  - The query loads the other trips with `startDate <= :endDate AND endDate >= :startDate`, a superset of the conflicts, and the predicate decides.
- **Refusal**: `TRIP-005`.

## Rule on `Appointment`: no crossing between trips (FR-014)

For appointments `x` of trip `X` and `y` of trip `Y`, with `X ≠ Y`:

```text
xs = toMoments(x.start, X.timeZone)[0]    xe = toMoments(x.end, X.timeZone)[0]
ys = toMoments(y.start, Y.timeZone)[0]    ye = toMoments(y.end, Y.timeZone)[0]
cross(x, y) = xs < ye  AND  ys < xe
```

- An end equal to a start does not cross.
- Appointments of the same trip are never compared.
- **Neighbors of trip `X`**: the trips `Y ≠ X` with `Y.startDate <= nextDay(X.endDate)` and `Y.endDate >= previousDay(X.startDate)`, and all their appointments. Brazil's zones are at most 3 hours apart, so a margin of one day is enough.
- **Checked on**:
  - **appointment add or edit**: the appointment as it would be saved, against the neighbors' appointments, after `APPT-003`. Refusal: `APPT-005`.
  - **trip edit that changes `timeZone`**: every appointment of the trip, read in the new zone, against the neighbors' appointments, after `TRIP-005`. Refusal: `TRIP-006`.
  - A trip edit that changes only dates moves no appointment, so it is not checked.

## Locking (research R5)

| Write                       | Locks, in this order                                       |
| --------------------------- | ---------------------------------------------------------- |
| Trip create                 | `pg_advisory_xact_lock(ITINERARY_WRITE_LOCK)`              |
| Trip edit                   | advisory lock, then the trip row `FOR UPDATE` (feature #4) |
| Appointment add or edit     | advisory lock, then the trip row `FOR SHARE` (feature #4)  |
| Trip delete                 | the row lock of `DELETE` only (unchanged)                  |
| Appointment delete          | the trip row `FOR SHARE` only (unchanged)                  |
| `GET /today`, `GET /trips…` | none: reads only                                           |

All locks are transaction-scoped and released at commit or rollback. `ITINERARY_WRITE_LOCK` is one fixed `bigint` constant.
