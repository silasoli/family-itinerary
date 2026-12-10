# CLAUDE.md

# Commands

```bash
npm install
cp .env.example .env   # EXPO_PUBLIC_API_BASE_URL: the PC's Wi-Fi address, port 3000
npx expo start         # scan the QR code with Expo Go, phone on the same Wi-Fi

npm run typecheck
npm run lint
npm test
npx expo-doctor
npm run build:apk      # EAS Build, profile "apk"
```

The local API is `../itinerary-api` (`docker compose up -d`, then
`npm run start:dev`). Read it, never change it from here.

# Pitfalls

- Add packages with `npx expo install`, never `npm install`, for anything with
  native code: it picks the SDK's version. Expo Go only runs the native modules
  it bundles, and `npx expo-doctor` must pass (missing native peers crash the
  APK, not Expo Go).
- A phone cannot reach the PC's `localhost`. Windows Firewall must allow
  inbound TCP 8081 (Metro) and 3000 (API) on the private network.
- "unable to verify the first certificate" from `expo start` (or from the
  API's mailer) means TLS interception on the PC: run Node with
  `NODE_OPTIONS=--use-system-ca`, which trusts Windows' root store and keeps
  verification on.
- Route files created while `expo start` runs may get wrong typed routes
  (`/trips/index` instead of `/trips`). Delete `.expo/types/router.d.ts` and
  restart `expo start` to regenerate them.
- TypeScript 6 includes no global types by default: tests import
  `describe`/`it`/`expect` from `@jest/globals`.

# Structure

Mirrors avelloz-mobile:

- `app/`: thin expo-router routes that render a screen from `features/`.
- `features/<area>/`: `XScreen.tsx` or `XForm.tsx`, `useX.ts` with the logic,
  `styles.ts`, and the zod `schema.ts` of a form.
- `components/`: `atoms`, `molecules`, `templates/screen` (`ScreenApp`,
  `ScreenAuth`).
- `hooks/`: `contexts/`, `queries/useGetX.ts`, `mutations/useX.ts`
  (TanStack Query).
- `services/`: `api.ts` (axios), `token-store.ts`, `<x>.service.ts` with
  `apiX` functions.
- `lib/`: `api-error.ts`, `query-client.ts`, `query-keys.ts`, `types/`.

# Decisions

- Users are the family, some with little familiarity with technology: text a
  little above usual (body 17), buttons at least 52 high (44 for a row of
  secondary actions), one clear action per button. Hoje, Viagens and Perguntar
  are the tabs; everything else opens over them.
- Text the user sees is in Brazilian Portuguese. Code, comments, commits, PRs
  and docs are in English. Comments explain why, never what.
- Times come and go as `YYYY-MM-DDTHH:MM`, the clock at the destination, with
  the trip's `timeZone`. Show them as received: never parse them into a `Date`
  or convert them by the phone's zone. Format dates from the text.
- Every API refusal is `{ timestamp, path, error: { id, message: string[] } }`.
  Show `error.message` as it is (`lib/api-error.ts`); only a dropped
  connection gets the app's own text.
- A 401 outside `/session/otp` and `/session/login` clears the session and
  returns to the login. On those two routes it is a wrong code, shown on the
  form.
- Online only: no offline mode, no analytics, no third-party SDK that receives
  data.
- The chat (Perguntar) only asks `POST /trips/:id/chat` about the trip Today
  shows; the AI is the API's business. Its screen follows the API's spec
  `005-ai-appointment-chat` (texts, 18/56 sizes, "Tentar de novo"). The
  messages live only on screen.

# Working style

- Build one screen per stage, test it against the local API, one commit per
  stage.
- Every stage ends with a summary of at most 10 lines and one question.

# Git

The conventions of `itinerary-api/CLAUDE.md`, followed by hand here (no hook):

- Never commit on `main`; only the human merges into it.
- Every branch starts from a GitHub issue of this repository:
  `^(feat|fix|chore|refactor|test|docs)/\d+-[a-z0-9-]+$`, e.g.
  `feat/1-android-app`.
- Commit messages match
  `^(feat|fix|chore|refactor|test|docs|ci|build|perf)(\([a-z0-9-]+\))?: .+$`,
  end with `(#N)`, are at most 72 characters, and go in a single `-m`.
- Issues are in Brazilian Portuguese, labelled "funcionalidade" or
  "tarefa técnica", on the "Family Itinerary" project board: "Em andamento"
  when work starts, "Em revisão" when the PR (in English, with `Closes #N`)
  opens.
