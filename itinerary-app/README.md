# itinerary-app

The family's Android app for the Family Itinerary, built with Expo and
installed as an APK. It talks to [itinerary-api](../itinerary-api).

## Running on a phone

1. Start the API locally (see its README) and allow inbound TCP 8081 and 3000
   in Windows Firewall.
2. `npm install`
3. `cp .env.example .env` and set `EXPO_PUBLIC_API_BASE_URL` to the PC's Wi-Fi
   address, such as `http://192.168.18.7:3000`.
4. `npx expo start` and scan the QR code with Expo Go, on the same Wi-Fi.

## Checks

```bash
npm run typecheck
npm run lint
npm test
```

## APK

`npm run build:apk` builds an installable APK on EAS Build (free plan,
profile `apk` in `eas.json`).

## Updates without a new APK

`npm run publish:update -- "what changed"` sends the current code to the
installed APKs through EAS Update. A phone downloads it when the app opens and
uses it the next time. Native changes still need a new APK: see `CLAUDE.md`.
