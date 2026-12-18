# Quickstart: validating the experience list

Endpoints in [contracts/experiences-api.md](./contracts/experiences-api.md), refusals in [contracts/errors.md](./contracts/errors.md).

## 1. API, locally

From `itinerary-api/`:

```bash
docker compose up -d
npm run migration:run            # applies CreateExperiences
npm run start:dev
docker compose exec -T postgres psql -U itinerary -d itinerary -c '\d experiences'
```

Expected: the columns of [data-model.md](./data-model.md). Then `npm run migration:revert && npm run migration:run`, and `npm run migration generate Nothing` finds no change.

With a token from the login (`POST /auth/...`, as in earlier quickstarts):

1. `POST /experiences` `{ "title": "Snowland" }` → `201`, `visited: false`, nulls for the rest.
2. `POST` with `"link": "chezpierre.com.br"` → `400 VAL-001` "O link deve começar com http:// ou https://.".
3. `PATCH /experiences/<id>` `{ "visited": true }` → `200`; `GET /experiences` lists it after the ones not done.
4. `PATCH` the same values again → `updatedAt` unchanged.
5. `DELETE` → `204`; again → `404 EXP-001`.

`npm run build`, `npm run lint:check`, `npm run test:unit` pass.

## 2. App, on the phone (Expo Go, local API)

From `itinerary-app/`, `npx expo start` (see the Commands of `itinerary-app/CLAUDE.md`). Check the spec's stories: the fourth tab, the two sections and their counts, "Abrir link", the mark moving its card after the API answers, the form's errors under the fields, delete with confirmation, the empty state, and a second account's addition showing on returning to the tab. `npm run typecheck`, `npm run lint`, `npm test` pass.

## 3. Production, in order

1. The owner runs `npm run migration:run` against Neon.
2. Merge: Vercel deploys the API.
3. `npm run publish:update -- "lista de experiências"` from `itinerary-app/`, then reopen the app twice on a phone.
