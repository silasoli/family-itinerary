# Contract: the calls to Open-Meteo

**Feature**: [spec.md](../spec.md) FR-023 | **Research**: [research.md](../research.md) R13

Two small requests, made by `ForecastService` from the backend with Node's `fetch`. No key, no account. 2 seconds for the two together, one `AbortSignal`, no retry. They run while the appointments are read.

Not called when no day of the trip is between today and 15 days ahead.

## 1. The city

```http
GET https://geocoding-api.open-meteo.com/v1/search?name=Salvador&count=10&language=pt&format=json&countryCode=BR
```

`name` is the trip's destination, as saved. The answer has `results`, absent when nothing is found:

```json
{
  "results": [
    {
      "name": "Salvador",
      "admin1": "Bahia",
      "latitude": -12.97563,
      "longitude": -38.49096,
      "timezone": "America/Bahia"
    }
  ]
}
```

The first result whose `timezone` is the trip's, or else the first.

## 2. The forecast

```http
GET https://api.open-meteo.com/v1/forecast?latitude=-12.97563&longitude=-38.49096&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max&timezone=America/Bahia&start_date=2026-12-19&end_date=2027-01-03
```

`timezone` is the trip's, so a day is a day at the destination. `start_date` is today or the trip's first day, the later; `end_date` is the trip's last day or 15 days ahead, the earlier.

```json
{
  "daily": {
    "time": ["2026-12-19", "2026-12-20"],
    "temperature_2m_min": [25.6, 25.3],
    "temperature_2m_max": [30.3, 30.5],
    "precipitation_probability_max": [57, 35]
  }
}
```

A day with a `null` value is left out.

## Failures

| Result                                                           | `read` returns | Log  |
| ---------------------------------------------------------------- | -------------- | ---- |
| both answered, with at least one whole day                       | the days       | none |
| no `results`                                                     | `null`         | warn |
| a connection error, 2 seconds gone, or any status other than 200 | `null`         | warn |
| a body of another shape, or no whole day                         | `null`         | warn |

The warning says only which kind it was: no destination, no coordinates. `read` never throws, so the forecast cannot fail a question.

## Terms

Checked on 2026-12-16: free for non-commercial use, private apps with no ads or subscriptions included, up to 10,000 calls a day, 5,000 an hour and 600 a minute per IP address, under CC-BY 4.0, which asks for credit ("Previsão: Open-Meteo.").
