# Research: The family's experience list

No unknown was left in the Technical Context: every decision below follows code already in the repository.

## R1. The "já fomos" mark is a `PATCH` with one field

- **Decision**: `PATCH /experiences/:id` with `{ "visited": true }` or `{ "visited": false }`. The card sends the value it shows ticked or not, never "toggle".
- **Rationale**: `PATCH` already changes only what is sent (FR-006, FR-007). Setting a value rather than flipping it makes two members marking at once leave it marked (spec, edge cases).
- **Alternatives**: `POST /experiences/:id/visited` and `DELETE` on it, which adds two routes for the same write; a toggle endpoint, which races.

## R2. Fields and limits reuse the existing decorators

- **Decision**: `title` with `singleLineText` (`src/common/validation/fields.ts`), 100. `place`, `link` and `notes` as the optional fields of `src/appointments/dto/appointment-fields.ts`: trim, blank or null saved as `null`, code points counted. `link` with the same `IsUrl` (`http`, `https`, protocol required) and message. `visited` with `IsBoolean`, `false` when absent on create, refused as `null` on edit.
- **Rationale**: same messages and the same behavior as trips and appointments; the limits are the spec's.
- **Alternatives**: copying `optionalText` and `optionalLine`, which are private to `appointment-fields.ts`. Instead they move, unchanged, to `src/common/validation/fields.ts` and are exported, so both modules use one copy; the appointments' tests guard the move.

## R3. Order in code, not in SQL

- **Decision**: `find()` and then sort with `compareExperiences`: `visited` false first, then `Intl.Collator('pt-BR', { sensitivity: 'base' })` on the title, then `createdAt`.
- **Rationale**: as `compareTrips`: `ORDER BY` on text depends on the database's collation, which may differ between Neon and the local Postgres.
- **Alternatives**: `ORDER BY visited, title COLLATE "pt-BR-x-icu"`, which depends on the ICU build of each Postgres.

## R4. No lock, no transaction

- **Decision**: plain repository calls. An edit reads the row, computes what changed, and writes only those columns with `update`; with nothing changed it returns the row as read, so `updatedAt` does not move.
- **Rationale**: an experience has no rule across rows, and last write wins (Principle V). `lockItineraryWrites` is for trips and appointments, which this list never touches.
- **Alternatives**: a transaction with `FOR UPDATE`, which protects no rule here.

## R5. The app ships by EAS Update

- **Decision**: the check box is a `Pressable` with Ionicons `checkbox` / `square-outline`; the form's mark is React Native's `Switch`; "Abrir link" uses `Linking.openURL`, as the appointment screen; the tab icon is Ionicons `bookmark` / `bookmark-outline`. The list refreshes with `useRefreshOnFocus` and `RefreshControl`, as `useTrips`.
- **Rationale**: all of it is already in the APK's JavaScript runtime; a package with native code (`expo-checkbox`) would need a new APK (`itinerary-app/CLAUDE.md`).
- **Alternatives**: `expo-checkbox`, refused for that reason.

## R6. The form checks what it can before sending

- **Decision**: a zod schema with the API's own messages: title present and at most 100, place at most 100, link empty or `http(s)://` and at most 2000, note at most 1000, title and place on one line. Every API refusal shows in the `ErrorBox` above "Salvar".
- **Rationale**: the spec's clarification. Code points are counted with `[...text].length`, like the API.
- **Alternatives**: presence only, as the trip form, which would show a length or link problem only in the box, away from its field.

## R7. Mutations refresh the list

- **Decision**: `QUERY_KEYS.experiences.all` and `.detail(id)`; each mutation invalidates `all`, and the edit and delete invalidate its `detail`. `EXP-001` in the form shows in the box; "Voltar" returns to the list, which reloads on focus.
- **Rationale**: the pattern of `useUpdateTrip` and `useDeleteTrip`.
- **Alternatives**: optimistic updates, refused in the clarification (the card moves after the API confirms).
