---
description: 'Task list for the experience list feature (issue #44)'
---

# Tasks: The family's experience list

**Input**: Design documents from `specs/009-experience-list/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: required. CLAUDE.md asks for tests from the spec before the code. Each task writes its own tests first and ends green, since `/next-task` commits it with the checks passing. Docs-only tasks have none.

**Organization**: the API serves the three stories at once, so it is foundational; the app is split by story. The three stories are P1 and ship together in one EAS Update.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task belongs to (US1, US2, US3)

Paths are written from the repository's root.

---

## Phase 1: Setup

**Purpose**: the amendment that lets the feature exist, and the shared field helpers.

- [X] T001 Amend `.specify/memory/constitution.md` as the owner allowed on 2026-12-17 (spec, Clarifications and Assumptions; plan, Constitution Check): Principle II adds the family's list of experiences, kept for future trips, to what the API stores; Principle III gets a fifth exception for the experience list (issue #44), with one additive migration run by hand in production, and says this list is not the "checklists and tasks" left out of scope. Bump the version and amendment date as the file's governance section asks. Docs only.
- [X] T002 Move `optionalText` and `optionalLine` unchanged from `itinerary-api/src/appointments/dto/appointment-fields.ts` to `itinerary-api/src/common/validation/fields.ts`, exported, and import them back in the appointments (research R2). No new test: the existing appointments tests must stay green.

---

## Phase 2: Foundational — the API (blocking for the app)

**Purpose**: the table and the five routes of [contracts/experiences-api.md](./contracts/experiences-api.md). Every story uses them.

**⚠️ CRITICAL**: no app task starts before this phase is done.

- [X] T003 Create the entity `itinerary-api/src/experiences/entities/experience.entity.ts` with every column of data-model.md `Experience` (`Experience.id`, `.title`, `.place`, `.link`, `.notes`, `.visited`, `.createdAt`, `.updatedAt`); list it in `itinerary-api/src/database/data-source.ts`; generate `npm run migration generate CreateExperiences` against the Docker Postgres, check it is one `CREATE TABLE` and its `down` one `DROP TABLE` (quickstart 1). Also the catalog `itinerary-api/src/experiences/constants/experiences.errors.ts` with `EXPERIENCE_ERRORS.NOT_FOUND` (`EXP-001`, contracts/errors.md). No unit test: the migration is checked by hand, as in quickstart 1.
- [X] T004 Write the field decorators and DTOs, tests first in `itinerary-api/tests/unit/experiences/dto/experience-fields.unit.spec.ts` (validate the DTOs with `class-validator` and the global pipe's options): `itinerary-api/src/experiences/dto/experience-fields.ts` (title with `singleLineText`, place with `optionalLine`, link and notes with `optionalText`, link with `IsUrl` as the appointments, visited with `IsBoolean`), `create-experience.dto.ts`, `update-experience.dto.ts`, `experience-response.dto.ts`. Limits and nullability from data-model.md `Experience.title`, `Experience.place`, `Experience.link`, `Experience.notes`, `Experience.visited`; messages from contracts/errors.md. Tests: each message of contracts/errors.md; whitespace trimmed; blank or null optional fields become `null`; line breaks refused in title, place and link and kept in notes; code points counted ("é" is 1); `visited` absent on create is `false` in the service, `null` on edit refused; `javascript:` and no-protocol links refused; unknown field refused.
- [X] T005 Implement `ExperiencesService` in `itinerary-api/src/experiences/services/experiences.service.ts` with `compareExperiences` (research R3, R4; data-model.md "Order of the list"), tests first in `itinerary-api/tests/unit/experiences/services/experiences.service.unit.spec.ts` with a mocked repository: `findAll` order (not visited first, pt-BR title ignoring case and accents, then `createdAt`); `create` with `visited` false by default; `findOne`, `update`, `remove` give `EXP-001` for a malformed id with no query and for an unknown one; `update` writes only changed columns, clears place, link or notes sent as `null`, and returns the row unchanged, with `update` not called, when nothing changes.
- [X] T006 Implement `ExperiencesController` (`@Controller('experiences')`, `AuthJwtGuard`, Swagger tags and responses as `TripsController`) and `ExperiencesModule`, imported in `itinerary-api/src/app.module.ts`; tests first in `itinerary-api/tests/unit/experiences/controllers/experiences.controller.unit.spec.ts` with a helper `itinerary-api/tests/unit/experiences/helpers/experiences-test-app.ts` (as `trips-test-app.ts`, reusing its `tokens`, with a mocked service): every route of contracts/experiences-api.md with its status; `AUTH-003` without a token on each; `VAL-001` with every problem in one refusal before `EXP-001`; `PATCH` with `{ "visited": true }` alone; `DELETE` answers `204` with no body.

**Checkpoint**: `npm run typecheck`, `npm run lint:check`, `npm run test:unit` green in `itinerary-api`, and quickstart 1 passes against the local API.

---

## Phase 3: User Story 1 — Write down an experience (P1)

**Goal**: the tab exists and a family member adds an experience.

**Independent Test**: spec, User Story 1.

- [X] T007 [US1] Add the app's data layer: `itinerary-app/lib/types/experience.ts` (data-model.md "Mapped in the app"), `QUERY_KEYS.experiences` in `itinerary-app/lib/query-keys.ts`, `itinerary-app/services/experiences.service.ts` (`apiGetExperiences`, `apiGetExperience`, `apiCreateExperience`, `apiUpdateExperience`, `apiDeleteExperience`), `itinerary-app/hooks/queries/useGetExperiences.ts`, `useGetExperience.ts`, and `itinerary-app/hooks/mutations/useCreateExperience.ts`, `useUpdateExperience.ts`, `useDeleteExperience.ts`, each invalidating as research R7. No test of its own: thin wrappers, as the trips'.
- [X] T008 [US1] Write the form's zod schema `itinerary-app/features/experiences/experience-form/schema.ts`, tests first in `schema.test.ts` (research R6): the API's messages for a missing title, each limit (data-model.md `Experience.title`, `.place`, `.link`, `.notes`, counted in code points), a line break in title or place, a link without `http(s)://`; empty optional fields accepted and sent as `null`.
- [X] T009 [US1] Build the form: `itinerary-app/features/experiences/experience-form/ExperienceForm.tsx` and `useExperienceForm.ts` (as `features/trips/trip-form/`), the route `itinerary-app/app/(app)/experiences/new.tsx`, fields, hints, `Switch` "Já fomos" and "Salvar" as spec "What the family sees"; API refusals in the `ErrorBox` above "Salvar"; on success, back to the list. Also the fourth tab in `itinerary-app/app/(app)/(tabs)/_layout.tsx` (Ionicons `bookmark`/`bookmark-outline`, between Viagens and Perguntar) with a first `itinerary-app/app/(app)/(tabs)/experiences.tsx` showing the heading and "Adicionar experiência", and the tabs line of `itinerary-app/CLAUDE.md`. Checked on the phone (quickstart 2).

---

## Phase 4: User Story 2 — See the list and open a link (P1)

**Goal**: the list in two sections, with "Abrir link".

**Independent Test**: spec, User Story 2.

- [X] T010 [US2] Write `itinerary-app/features/experiences/sections.ts`, tests first in `sections.test.ts`: splits the API's list into "Ainda não fomos" and "Já fomos" keeping its order, with counts, and leaves out an empty section.
- [X] T011 [US2] Build the list: `itinerary-app/features/experiences/ExperiencesScreen.tsx`, `useExperiences.ts` (as `useTrips`, with `useRefreshOnFocus` and `RefreshControl`), `styles.ts`, and the card `itinerary-app/components/molecules/ExperienceCard/index.tsx` (title, place, note cut at two lines, "Abrir link" with `Linking.openURL` only with a link, muted title when done); the empty state and the connection error with "Tentar de novo" as spec "What the family sees"; the route `itinerary-app/app/(app)/(tabs)/experiences.tsx` renders it. The mark shows here, still read-only. Checked on the phone (quickstart 2).

---

## Phase 5: User Story 3 — Mark as done, correct or remove (P1)

**Goal**: the mark from the list, the edit form and delete.

**Independent Test**: spec, User Story 3.

- [X] T012 [US3] Make the card's "Já fomos" check box a `Pressable` with Ionicons `checkbox`/`square-outline` (research R5) that sends `PATCH { visited }` with the new value, busy while saving, the card moving only after the API answers, and a failure shown in the `ErrorBox` above the list (spec, Clarifications). Checked on the phone.
- [X] T013 [US3] Add editing and delete: tapping a card opens `itinerary-app/app/(app)/experiences/[id]/edit.tsx`, the same form loaded from `useGetExperience`, headed "Editar experiência", with "Apagar experiência" and its confirmation "Apagar esta experiência?" ("Apagar", "Cancelar"); after saving or deleting, back to the list; `EXP-001` in the form's box. Checked on the phone.

**Checkpoint**: `npm run typecheck`, `npm run lint`, `npm test` green in `itinerary-app`, and every scenario of quickstart 2 checked on the phone.

**Phone check (review of 2026-12-18)**: T009, T011, T012 and T013 were committed with the checks green before being tried on a phone. The owner checked quickstart 2 on the phone on 2026-12-18, after the review's fix of the saving marks.

---

## Phase 6: Polish

- [X] T014 Run `npm run publish:update -- --dry-run` from `itinerary-app/` to check the bundle builds for the installed APK with no native change, and record in quickstart.md the production order (migration on Neon, merge, update) as done or pending. Docs only.

---

## Dependencies

- T001 first; T002 before T004.
- Phase 2 in order: T003 → T004 → T005 → T006.
- The app needs Phase 2: T007 → T008 → T009 (US1) → T010 → T011 (US2) → T012 → T013 (US3) → T014.
- US2 needs the tab of US1; US3 needs the card of US2 and the form of US1.

## Parallel opportunities

- T001 and T002 touch different files.
- T008 and T010 are pure functions in the app and could be written while Phase 2 is under review, but `/next-task` runs one task at a time, in order.

## Implementation strategy

One delivery: the three stories ship together in one EAS Update, after the migration runs on Neon and the API is deployed (quickstart 3). Each phase ends green, so the work can stop between them.
