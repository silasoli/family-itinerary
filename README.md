# Family Itinerary

The family's trip itinerary: trips, appointments day by day, the day's PDF and
the Today screen.

| Folder | What it is |
| --- | --- |
| [`itinerary-api`](itinerary-api) | The API: NestJS, Postgres and TypeORM, deployed on Vercel |
| [`itinerary-app`](itinerary-app) | The Android app: Expo, installed as an APK |
| [`specs`](specs) | The spec, plan, tasks and HTTP contracts of each feature |

The two are independent npm projects: run `npm install` and every script
inside each folder. Their READMEs say how to run them.

## Run everything locally

1. `docker compose up -d`: the local Postgres.
2. In `itinerary-api`: `npm install`, `cp .env.example .env` and fill it in,
   `npm run migration:run`, then `npm run start:dev`.
3. In `itinerary-app`: `npm install`, `cp .env.example .env` with the PC's
   Wi-Fi address, then `npx expo start`.
