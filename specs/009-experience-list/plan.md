# Implementation Plan: The family's experience list

**Branch**: `feat/44-experience-list` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/009-experience-list/spec.md` (issue #44)

Paths here are written from the repository's root.

## Summary

A list of experiences shared by the whole family, tied to no trip: title, optional place, link and note, and a "já fomos" mark. Three parts, in this order:

- **Constitution**: the amendment the owner allowed on 2026-12-17 (Principles II and III), before any code.
- **API**: a new `experiences` module, a mirror of `trips` without its rules: a guarded `/experiences` resource with `GET`, `POST`, `GET :id`, `PATCH :id` and `DELETE :id`. The mark is a `PATCH` with `{ "visited": true | false }` alone (research R1). One table, `experiences`, created by the additive migration `CreateExperiences`. Order in code with the pt-BR collator, as for trips (R3). One catalog, `EXPERIENCE_ERRORS`, with `EXP-001`.
- **App**: a fourth tab, "Experiências", a list screen in two sections and a form, built only from what the app already has (Ionicons, `Switch`, `Linking`, TanStack Query), so it ships by EAS Update (R5).

## Technical Context

**Language/Version**: TypeScript on Node.js 22 (API); TypeScript with React Native 0.88 on Expo SDK 58 (app).

**Primary Dependencies**: API: NestJS 11, TypeORM 0.3 with `pg`, `class-validator`, `class-transformer`, `@nestjs/swagger`. App: expo-router, TanStack Query 5, react-hook-form with zod 4, `@expo/vector-icons`. No new dependency in either.

**Storage**: Postgres (Docker locally, Neon in production). One new table, `experiences`, no foreign key. No existing table changes.

**Testing**: API: Jest with supertest over the Nest app, no database (`npm run test:unit`), as in `tests/unit/trips/`. The migration is checked by hand against the Docker Postgres ([quickstart.md](./quickstart.md)). App: Jest for the pure functions (the zod schema, the split into sections); the screens are checked on the phone with Expo Go.

**Target Platform**: Vercel serverless function (`src/serverless.ts`) for the API; the family's installed APK, through EAS Update, for the app.

**Project Type**: a REST API and its only client, an Android app.

**Performance Goals**: 200 experiences listed in under 2 seconds on a mobile connection (SC-004): one query, an in-memory sort, about 100 KB at the worst.

**Constraints**: zero cost; serverless, no state between requests; user-facing text in pt-BR; nothing native in the app (EAS Update only); the migration additive, run by hand in production before the deploy.

**Scale/Scope**: a few dozen experiences, at most a few hundred; 5 endpoints; 2 screens and 1 tab.

## Constitution Check

_GATE: checked before Phase 0, and again after Phase 1._

| Principle | Check | Result |
| --- | --- | --- |
| I. Family only | Every endpoint behind `AuthJwtGuard`; every member reads and edits every experience; no owner recorded. | Pass |
| II. Minimal, private data | Text only (no upload), no document numbers, no third party. The list is not trip data: **needs the amendment** adding the family's list of experiences. | Pass with the amendment |
| III. Deadline-driven scope | A migration in production after 2026-12-13, and a list with a done mark, which could be read as "checklists and tasks". **Needs the amendment**: a fifth exception for #44 with one additive migration, saying the list is not "checklists and tasks". | Pass with the amendment |
| IV. AI with confirmation | The chat does not read or write the list. | N/A |
| V. Stable contract | Only new endpoints; nothing the installed APK uses changes. Unknown fields refused by the global pipe; every endpoint in Swagger; errors from the catalog; messages in pt-BR. | Pass |
| VI. Explicit schema | A generated, additive migration committed with the entity; UUID key; `timestamptz` for `createdAt`/`updatedAt`. No time of day involved. | Pass |
| VII. Serverless, zero cost | Nothing kept between requests, no new service, no setup outside `configureApp()`. | Pass |

The amendment is the first task, in this feature's PR, as the owner allowed on 2026-12-17 (spec, Clarifications). With it, no violation is left, so Complexity Tracking stays empty.

**After Phase 1**: the design adds nothing the table above does not cover. Still a pass, with the amendment.

## Project Structure

### Documentation (this feature)

```text
specs/009-experience-list/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── experiences-api.md
│   └── errors.md
└── tasks.md            # /speckit-tasks
```

### Source Code

```text
.specify/memory/constitution.md          # amendment, Principles II and III

itinerary-api/
├── src/experiences/
│   ├── constants/experiences.errors.ts  # EXPERIENCE_ERRORS (EXP-001)
│   ├── controllers/experiences.controller.ts
│   ├── dto/experience-fields.ts         # decorators of the five fields
│   ├── dto/create-experience.dto.ts
│   ├── dto/update-experience.dto.ts
│   ├── dto/experience-response.dto.ts
│   ├── entities/experience.entity.ts
│   ├── services/experiences.service.ts  # + compareExperiences
│   └── experiences.module.ts
├── src/common/validation/fields.ts      # gains optionalText/optionalLine, moved from appointments
├── src/app.module.ts                    # imports ExperiencesModule
├── src/database/data-source.ts          # lists Experience
├── src/database/migrations/<ts>-CreateExperiences.ts
└── tests/unit/experiences/
    ├── helpers/experiences-test-app.ts
    ├── controllers/experiences.controller.unit.spec.ts
    └── services/experiences.service.unit.spec.ts

itinerary-app/
├── app/(app)/(tabs)/_layout.tsx         # fourth tab
├── app/(app)/(tabs)/experiences.tsx
├── app/(app)/experiences/new.tsx
├── app/(app)/experiences/[id]/edit.tsx
├── features/experiences/
│   ├── ExperiencesScreen.tsx, useExperiences.ts, sections.ts (+ .test.ts), styles.ts
│   └── experience-form/ExperienceForm.tsx, useExperienceForm.ts, schema.ts (+ .test.ts)
├── components/molecules/ExperienceCard/index.tsx
├── hooks/queries/useGetExperiences.ts, useGetExperience.ts
├── hooks/mutations/useCreateExperience.ts, useUpdateExperience.ts, useDeleteExperience.ts
├── services/experiences.service.ts
├── lib/types/experience.ts, lib/query-keys.ts
└── CLAUDE.md                            # four tabs
```

**Structure Decision**: the API module mirrors `src/trips/` (controller, service, DTOs, entity, errors), and the app mirrors `features/trips/` with its hooks and service, as `itinerary-app/CLAUDE.md` asks. The edit form reads the experience from `GET /experiences/:id`, as the trip form does.

## Complexity Tracking

None.
