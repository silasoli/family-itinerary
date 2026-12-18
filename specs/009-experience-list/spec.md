# Feature Specification: The family's experience list

**Feature Branch**: `feat/44-experience-list`

**Issue**: #44 (Lista de experiências)

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Lista de experiências da família para lembrar de visitar: CRUD com título, lugar, link, observação e marcação "já fomos". A lista é da família toda, não de uma viagem. API (tabela, migration, rotas) e app (tela de lista e formulário), entregue por EAS Update, sem APK novo."

## Why

During the trip the family hears of places to go (a restaurant, a show, a park) that do not fit the days left, or that belong to some other trip. Today they end up in a chat message and are forgotten. One list, shared by the whole family and tied to no trip, keeps them until someone goes, and shows what was already done.

## Clarifications

### Session 2026-12-17

- Q: The list needs a migration in production, which Principle III forbids since 2026-12-13; amend the constitution, ship after the trip, or drop it? → A: Amend now: #44 becomes a fifth exception allowing one additive migration, the list is stated not to be "checklists and tasks", and Principle II covers the family's list.
- Q: When does a card move after its "Já fomos" mark is tapped? → A: Once the API confirms; on failure it stays and the error shows above the list.
- Q: When does the list reload to show other family members' changes? → A: Each time the tab is opened, and on pull-to-refresh.

## User Scenarios & Testing _(mandatory)_

All three stories ship together, in one EAS Update. Their order is the order of implementation.

### User Story 1 - Write down an experience (Priority: P1)

A logged-in family member writes down something the family wants to do: its title and, if they know them, the place, a link and a note.

**Why this priority**: without it there is no list.

**Independent Test**: add "Fondue no Chez Pierre", place "Gramado", a link to its site and the note "reservar antes", and see it under "Ainda não fomos" on another family member's phone.

**Acceptance Scenarios**:

1. **Given** a logged-in family member, **When** they save an experience with a title, a place, a link and a note, **Then** it is saved with exactly those details, not marked as done, and appears in every family member's list.
2. **Given** a logged-in family member, **When** they save an experience with only a title, **Then** it is saved, and the place, link and note stay empty.
3. **Given** a logged-in family member, **When** they save an experience with no title, or one made only of spaces, **Then** nothing is saved and the form says "Informe o título da experiência." under the title.
4. **Given** a logged-in family member, **When** they save a link that is not a web address (`chezpierre.com.br` with no `https://`, `ftp://…`, `javascript:…`), **Then** nothing is saved and the form says the link must start with `http://` or `https://`.
5. **Given** a logged-in family member, **When** they save an experience already marked "Já fomos", **Then** it is saved under "Já fomos" (they may write down something done to remember it).
6. **Given** someone who is not logged in, or whose session is invalid or expired, **When** they try to save an experience, **Then** they get the session refusal (`AUTH-003`) and nothing is saved.

---

### User Story 2 - See the list and open a link (Priority: P1)

A family member opens the list, sees first what the family has not done yet, and opens an experience's link in the browser.

**Why this priority**: the list is only useful if it is quick to read when choosing what to do.

**Independent Test**: with three experiences, one of them done, open the "Experiências" tab, check the two sections and their order, and tap "Abrir link".

**Acceptance Scenarios**:

1. **Given** experiences "Snowland" and "Alpen Park" not done and "Lago Negro" done, **When** a family member opens the list, **Then** "Ainda não fomos (2)" shows "Alpen Park" then "Snowland", and "Já fomos (1)" shows "Lago Negro" below them.
2. **Given** an experience with a link, **When** a family member taps "Abrir link", **Then** the link opens in the phone's browser.
3. **Given** an experience with no link, place or note, **When** it is shown, **Then** it shows only its title and its "Já fomos" mark, with no empty line and no "Abrir link".
4. **Given** no experiences, **When** a family member opens the list, **Then** they see "Nenhuma experiência ainda." below the "Adicionar experiência" button, not an error.
5. **Given** the list open on one phone, **When** another family member adds an experience and the first one opens the tab again or pulls the list down, **Then** the new experience shows.
6. **Given** the API cannot be reached, **When** a family member opens the list, **Then** they see the connection message the other screens show, with "Tentar de novo".

---

### User Story 3 - Mark as done, correct or remove (Priority: P1)

A family member marks an experience as done once the family goes, undoes a mark tapped by mistake, corrects a detail, or removes an experience nobody wants anymore.

**Why this priority**: "já fomos" is what separates this list from a note; without editing, a typo stays forever.

**Independent Test**: tap "Já fomos" on an experience and see it move to "Já fomos"; tap again and see it back. Open it, change the note, save. Open it, tap "Apagar", confirm, and see it gone.

**Acceptance Scenarios**:

1. **Given** an experience under "Ainda não fomos", **When** a family member taps its "Já fomos" mark in the list, **Then** it moves to "Já fomos" as soon as the API confirms, with no form, and every family member sees it there.
2. **Given** an experience under "Já fomos", **When** a family member taps its mark, **Then** it goes back to "Ainda não fomos".
3. **Given** an experience, **When** a family member taps it, changes the note and saves, **Then** the note changes and every other detail stays as it was.
4. **Given** an experience with a place and a link, **When** a family member clears both in the form and saves, **Then** both are empty afterwards.
5. **Given** an experience, **When** a family member taps "Apagar" and confirms, **Then** it is gone from every family member's list. **When** they cancel instead, **Then** nothing changes.
6. **Given** an experience that another family member already deleted, **When** someone saves, marks or deletes it, **Then** they get "Experiência não encontrada." (`EXP-001`), and once they leave the message the list is reloaded without it.
7. **Given** no connection, or a server failure, **When** a family member marks, saves or deletes an experience, **Then** nothing moves or closes: the error shows above the list (for a mark) or above "Salvar" (in the form), as on the other screens, and they can try again.

---

### Edge Cases

- **Whitespace**: removed around every text. A place, link or note made only of whitespace is saved as empty; a title made only of whitespace is refused as missing.
- **Line breaks**: refused in the title, the place and the link, which are one line. Allowed in the note.
- **Lengths**, counted in Unicode characters (code points), as for trips: title and place up to 100, link up to 2,000, note up to 1,000. Over the limit is refused, and the message gives the limit.
- **Link**: only `http://` and `https://` addresses are accepted, so "Abrir link" always opens a browser and never another app or a script.
- **Clearing an optional detail**: sending it empty or null clears it. Sending the title empty or null is refused, never read as "keep the saved title".
- **An edit that changes nothing**: the experience is returned as it is, and its "last changed" moment does not move.
- **Same title twice**: allowed. The family may want "Café colonial" in two cities.
- **Order ties**: within a section, Portuguese alphabetical order of the title, ignoring case and accents, then the moment it was written down, earliest first.
- **Two family members at once**: the last change saved wins. Marking "já fomos" sets the mark to the value tapped, so two people marking the same experience at once both leave it marked, never undone.
- **Deleting a trip**: does not touch the list, which belongs to no trip.
- **Unknown details** sent with an experience: refused, with the field named in Portuguese, and nothing is saved.
- **Several problems at once**: all reported in one refusal (`VAL-001`), before "experience not found".
- **Emoji and accents**: saved and shown as typed. Nothing of this list goes into the day's PDF.
- **A long list**: shown whole, no pages. The family is expected to keep a few dozen, at most a few hundred.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Only logged-in family members can list, add, edit, mark or delete experiences. A request without a valid session is refused with `AUTH-003` before any data is read or changed.
- **FR-002**: There is one list for the whole family. Every family member sees and changes every experience, whoever wrote it down. It belongs to no trip, and no trip change touches it.
- **FR-003**: An experience has a title (required, one line, 1 to 100 characters), a place (optional, one line, up to 100), a link (optional, one `http://` or `https://` address, up to 2,000), a note (optional, up to 1,000, line breaks allowed) and a "já fomos" mark (yes or no, "no" when not sent).
- **FR-004**: The list returns every experience: first those not done, then those done, each part in Portuguese alphabetical order of the title (ignoring case and accents), then by the moment it was written down.
- **FR-005**: Opening an experience by its identifier returns all its details.
- **FR-006**: Editing changes only the details sent and keeps the rest; FR-003 applies to the experience as it would be after the edit, and a refused edit changes nothing. The "last changed" moment moves only when a detail actually changes.
- **FR-007**: The "já fomos" mark can be set to a given value on its own, from the list, without sending the other details.
- **FR-008**: Deleting an experience removes it for good. The app asks to confirm first.
- **FR-009**: Opening, editing, marking or deleting an identifier that is not an existing experience, malformed identifiers included, is refused with `EXP-001`.
- **FR-010**: A request carrying any detail beyond those of FR-003 is refused, and nothing is saved.
- **FR-011**: Every refusal comes from the error catalog with a message in Brazilian Portuguese, in this order: every problem with the details, in one refusal; then "experience not found".
- **FR-012**: Each experience records when it was written down and last changed, returned for display only. Who wrote it is not recorded.
- **FR-013**: The new endpoints only add to the contract: nothing the installed APK uses changes. The app's part ships by EAS Update to the installed APK, with no new native package and no new APK.

### What the family sees

- **Where**: a fourth tab, "Experiências", between "Viagens" and "Perguntar", with a bookmark icon (filled when selected, outlined otherwise, like the other tabs). The tabs become Hoje, Viagens, Experiências, Perguntar, and the app's `CLAUDE.md` says so in the same change.
- **Freshness**: the list reloads each time its tab is opened, on pull-to-refresh, and after any change made on this phone. A mark moves its card only once the API confirms it.
- **The list screen**: the heading "Experiências", and below it the "Adicionar experiência" button (full width, 52 high). Then two sections, "Ainda não fomos (N)" and "Já fomos (N)"; a section with nothing in it is left out. Each experience is a card:
  - the title, in bold;
  - the place, on the line below, when there is one;
  - the note, up to two lines, cut with "…", when there is one;
  - a row of two secondary buttons (44 high): "Abrir link", only when there is a link, and the "Já fomos" mark, a check box with its label, ticked for those done. The check box is drawn with the icons the app already has, with no new package, so it ships by EAS Update.
  - While a mark is being saved, its button shows it is busy and cannot be tapped again. A mark that fails leaves the card where it was and shows the error above the list.
  - Cards under "Já fomos" show their title in a muted color, so what is left to do stands out.
  - Tapping the card outside its buttons opens the form to edit it.
- **The form** (opens over the tabs, with "Voltar"): heading "Nova experiência" or "Editar experiência"; fields "Título", "Lugar" (hint "Ex.: Gramado, Rua Coberta"), "Link" (hint "https://…", the keyboard for addresses) and "Observação" (several lines); the switch "Já fomos"; the "Salvar" button. When editing, "Apagar experiência" below it, which asks "Apagar esta experiência?" with "Apagar" and "Cancelar". As in the trip form, the app checks the title, the lengths and the link before sending and shows each problem under its field; a refusal from the API (`VAL-001`, `EXP-001`, connection or server failure) shows in the error box above "Salvar".
- **After the form**: saving or deleting returns to the list, which reloads. `EXP-001` shows in the form's error box; leaving it returns to the list, which reloads without that experience.
- **Empty list**: the heading and the "Adicionar experiência" button stay at the top, and "Nenhuma experiência ainda." shows below them, with no second button.
- Text sizes, colors and buttons follow the app's other screens (body 17, buttons at least 52 high).

### Refusals

| Refusal                                         | Identifier | Message (pt-BR)                                                                                                                                                                                                           |
| ----------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No session, or an invalid or expired one        | `AUTH-003` | "Sessão inválida. Entre de novo."                                                                                                                                                                                         |
| One or more details missing, invalid or unknown | `VAL-001`  | One message per problem, all listed together. For example: "Informe o título da experiência.", "O título pode ter até 100 caracteres.", "O link deve começar com http:// ou https://.", "A observação pode ter até 1000 caracteres." |
| The experience does not exist                   | `EXP-001`  | "Experiência não encontrada."                                                                                                                                                                                             |

### Key Entities

- **Experience**: something the family wants to do or did, shared by the whole family and tied to no trip. It has a title, an optional place, link and note, a "já fomos" mark, and when it was written down and last changed.

## Success Criteria _(mandatory)_

- **SC-001**: A family member writes down an experience in under 30 seconds, and it shows on every family member's list the next time they open the tab or pull it down.
- **SC-002**: Marking or unmarking "já fomos" takes one tap from the list, with no form.
- **SC-003**: 100% of attempts with no title, a detail over its limit, a link that is not `http(s)`, or an unknown detail are refused; nothing is saved and every problem is named in Portuguese.
- **SC-004**: With 200 experiences, the list appears in under 2 seconds on a typical mobile connection.
- **SC-005**: The feature reaches the installed APK by EAS Update; the phones need no new install.

## Assumptions

- **Constitution**: amended in this feature's change, as the owner allowed on 2026-12-17. Principle III gets a fifth exception: the experience list (issue #44), which needs one additive migration run by hand in production; it also states that this list is not the "checklists and tasks" left out of scope. Principle II adds the family's list of experiences, kept for future trips, to the data the API stores.
- **Migration**: additive (one new table), so it can run in production before the deploy that uses it (Principle VI).
- **No authorship**: as with trips, who wrote an experience down is not recorded.
- **No date for "já fomos"**: only yes or no. When the family went is not recorded.
- **Place is free text**: no map, no coordinates, no "Como chegar" link. The family may paste a Google Maps address as the link.
- **No search, filter or categories**: a few dozen items read fine in two sections.
- **Out of scope**: linking an experience to a trip or turning it into an appointment, photos, ratings, the AI chat reading the list, and sharing outside the family.
- **Dependency**: login (#2) and the app's tabs, already in production.
