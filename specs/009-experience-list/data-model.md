# Data Model: The family's experience list

## Experience (table `experiences`)

| Column | Type | Null | Rule |
| --- | --- | --- | --- |
| `id` | `uuid`, primary key, `uuid_generate_v4()` | no | |
| `title` | `varchar(100)` | no | one line, 1 to 100 code points after trimming |
| `place` | `varchar(100)` | yes | one line, up to 100; blank saved as `null` |
| `link` | `varchar(2000)` | yes | `http://` or `https://`, up to 2000; blank saved as `null` |
| `notes` | `varchar(1000)` | yes | up to 1000, line breaks allowed; blank saved as `null` |
| `visited` | `boolean`, default `false` | no | "já fomos" |
| `createdAt` | `timestamptz`, `now()` | no | written down |
| `updatedAt` | `timestamptz`, `now()` | no | last changed; moves only when a column changes |

- No foreign key and no index beyond the primary key: it belongs to no trip, and it is always read whole.
- `varchar(n)` in Postgres counts characters, which matches the code points the API counts.
- The entity is listed in `src/database/data-source.ts`, or `migration generate` will not see it.

## Migration `CreateExperiences`

Generated with `npm run migration generate CreateExperiences`. Additive: one `CREATE TABLE`, and `DROP TABLE` on revert. It runs by hand in production before the deploy that uses it (Principle VI).

## States

`visited`: `false` ⇄ `true`, set to a value by `POST` or `PATCH`, never toggled by the API. Deletion is final.

## Order of the list

1. `visited = false` before `true`;
2. title, `Intl.Collator('pt-BR', { sensitivity: 'base' })`;
3. `createdAt`, earliest first.

## Mapped in the app (`lib/types/experience.ts`)

`Experience = { id, title, place: string | null, link: string | null, notes: string | null, visited: boolean, createdAt, updatedAt }`. The screen splits the list in "Ainda não fomos" and "Já fomos" keeping the API's order (`features/experiences/sections.ts`).
