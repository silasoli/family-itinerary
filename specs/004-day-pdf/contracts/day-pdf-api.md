# Contract: Day PDF API

The endpoint the family's app calls to export one day of a trip. A success answers with the PDF file. Every refusal answers with the usual JSON error body ([errors.md](./errors.md)). The content of the PDF is in [data-model.md](../data-model.md).

`GET /trips/{id}/pdf` requires `Authorization: Bearer <JWT>`. Without a valid session the answer is `401 AUTH-003`, before the query is checked or any data is read. The global rate limit applies, as on every endpoint.

## `GET /trips/{id}/pdf` — one day of a trip as a PDF

**Path**:

| Parameter | Type | Notes                                                     |
| --------- | ---- | --------------------------------------------------------- |
| `id`      | UUID | The trip. A malformed or unknown id gives `404 TRIP-001`. |

**Query**: one required parameter, nothing else.

| Parameter | Type         | Notes                                                                                              |
| --------- | ------------ | -------------------------------------------------------------------------------------------------- |
| `date`    | `YYYY-MM-DD` | The day, one of the trip's days, start and end included. Years 2000–2099. Blank counts as missing. |

Example: `GET /trips/6f1c2b9e-8a4d-4c55-9a3e-2f0b6f2d7a10/pdf?date=2026-12-20`.

**200 OK**: the PDF, built whole before the answer starts.

| Header                | Value                                                    |
| --------------------- | -------------------------------------------------------- |
| `Content-Type`        | `application/pdf`                                        |
| `Content-Disposition` | `attachment; filename="roteiro-salvador-2026-12-20.pdf"` |
| `Content-Length`      | the size of the file                                     |
| `Cache-Control`       | `no-store`                                               |

The body starts with `%PDF-`. A day with no appointments is a `200` with a PDF that says "Nenhum compromisso neste dia.", not a refusal.

The file name is `roteiro-<destination>-<date>.pdf`, the destination in lowercase ASCII with hyphens ([research.md](../research.md), R4):

| Destination                | File name for 2026-12-20                         |
| -------------------------- | ------------------------------------------------ |
| `Salvador`                 | `roteiro-salvador-2026-12-20.pdf`                |
| `São Miguel dos Milagres`  | `roteiro-sao-miguel-dos-milagres-2026-12-20.pdf` |
| `Fernando de Noronha (PE)` | `roteiro-fernando-de-noronha-pe-2026-12-20.pdf`  |
| `🏝️`                       | `roteiro-2026-12-20.pdf`                         |

## Refusals

| Status | Id         | When                                                                                                   |
| ------ | ---------- | ------------------------------------------------------------------------------------------------------ |
| 401    | `AUTH-003` | No token, or a malformed, expired or invalid one                                                       |
| 400    | `VAL-001`  | `date` missing, blank, not `YYYY-MM-DD`, not a real date, out of 2000–2099; or another query parameter |
| 404    | `TRIP-001` | The trip id is malformed or does not exist, also when the trip is deleted during the request           |
| 400    | `PDF-001`  | `date` is valid but not one of the trip's days                                                         |

Examples, with the spec's example trip (2026-12-17 to 2027-01-03):

- `?date=2026-12-17` and `?date=2027-01-03`: `200`, "Dia 1 de 18" and "Dia 18 de 18".
- `?date=2026-12-16`, `?date=2027-01-04`: `400 PDF-001`.
- no `date`, `?date=`, `?date=%20%20`: `400 VAL-001`, "Informe o dia.".
- `?date=20/12/2026`, `?date=2026-12-20T10:00`, `?date=2027-02-30`: `400 VAL-001`, "Data inválida. Use AAAA-MM-DD.".
- `?date=1999-12-31`, `?date=2100-01-01`: `400 VAL-001`, "A data deve estar entre 2000 e 2099.".
- `?date=2026-12-20&formato=a4`: `400 VAL-001`, "O campo formato não é permitido.".

## Compatibility

The endpoint is new. The trip view (`GET /trips/{id}`) keeps its contract: it now reads the trip and its appointments in one snapshot, which changes no field. The app already installed keeps working (Principle V).
