# Feature Specification: AI Appointment Chat

**Feature Branch**: `feat/28-ai-appointment-chat`

**Issue**: #28 (Chat com IA para criar compromissos)

**Created**: 2026-12-07

**Status**: Draft

**Input**: User description: "Chat com IA no app para criar compromissos da viagem por linguagem natural (ex.: "jantar amanhã às 20h no restaurante X"). A IA interpreta o pedido e mostra o compromisso proposto (título, data, hora, local, viagem); nada é salvo sem a confirmação explícita do usuário, que pode editar ou cancelar. Usuários: eu e meus pais, com pouca familiaridade com tecnologia, então mensagens simples e em português. Fora do escopo: editar ou apagar compromissos pelo chat, histórico de conversa persistente. Restrições: a chave da API de IA fica só no backend; o fuso de referência é o da viagem; precisa estar em produção até 12/12, antes do congelamento." From the issue: "um chat no app em que a família descreve um compromisso em português simples e a IA mostra o compromisso proposto, que só é salvo depois que a pessoa confirma."

## Clarifications

### Session 2026-12-07

- Q: Which stories must be in production by 2026-12-12? → A: Only User Story 1: creating an appointment with confirmation ("Salvar", "Mudar algo", "Cancelar") and the fallback "Tentar de novo" / "Abrir formulário". The chat's questions about what is missing (User Story 2) and its tailored replies (User Story 3) are post-trip. The owner first chose all four stories of the first draft, then cut the scope before the plan.
- Q: Which AI provider, and may it use the family's messages to train its models or have people read them? → A: Groq's free plan, with no card, through its OpenAI-compatible API, which meets Principle VII with no amendment. Its terms forbid training on the messages, and Zero Data Retention is turned on (see Assumptions, "The AI service"). OpenAI's paid API stays a documented alternative, only after an amendment to the constitution. This feature trains no model: it only calls the provider's API.
- Q: Who fills what the message leaves out: fixed rules in the API's code, or the AI? → A: The API's code, with unit tests: relative days, weekdays (from the trip's first day for a trip not started yet), days without a month, the 1-hour default end, a lodging's 14:00 and 12:00, and the fixed message for each missing piece. The AI only reports what the message says.
- Q: What does the screen offer when the chat cannot answer (`CHAT-001`, no signal, or a request that never comes back)? → A: The app stops waiting after 20 seconds or on a network error and says "Sem internet agora. Confira a conexão e tente de novo.". Below that message and below `CHAT-001` come "Tentar de novo", which sends the same message again, and "Abrir formulário".
- Q: Where is the button that opens the chat, and how large are the texts and buttons? → A: "Criar compromisso por mensagem" spans the width of the trip screen and of Today, at the top, above the usual add button. The chat's texts are at least 18 sp and follow the phone's font size; its buttons are at least 56 dp tall.

Settled with the spec-reviewer's alternative, and confirmed by the owner with the spec: the code decides the first two, and the other four close dead ends in the screen.

- The chat's request limit is the one the API's throttling already applies: per IP address and per running instance, checked before the session (FR-012, FR-015). The provider's own quota refusal becomes `CHAT-001`.
- The AI's key is optional at boot: a missing key logs a warning, as an empty allow list does, and the chat answers `CHAT-001` while Today, the PDF and the rest keep working (FR-013).
- An optional detail that breaks its rule is left out of the proposal, which is still shown (FR-009).
- The app sends only the newest 20 messages of a conversation, so its limit never reaches the family. This belongs to the conversation of User Story 2, post-trip.
- Leaving the chat while a card has its buttons asks first (FR-023).
- After a save through "Mudar algo", the card shows what was saved (FR-022).

Raised by `/speckit-analyze` and approved by the owner: a day said for the end counts from the start's day, not from today, so "pousada de sábado a segunda" ends on the Monday after that Saturday (edge cases, "Reading dates and times").

## User Scenarios & Testing _(mandatory)_

This is the stretch goal of Principle III. Every must-have (trips #3, appointments #4, Today #5, day PDF #6) is merged, so it delays none of them.

- **User Story 1 is the delivery**: in production by 2026-12-12, since from 2026-12-13 only fixes ship.
- **User Stories 2 and 3 are post-trip**: they are not part of this delivery, `tasks.md` holds no task for them, and the Functional Requirements cover only User Story 1. They come back after the trip, once Principle III is amended to set the scope after it (by 2026-12-31). Their contract changes only add details, so the installed app keeps working (Principle V).

The examples below use the trip "Férias de dezembro" to "Salvador", from 2026-12-17 (a Thursday) to 2027-01-03, in `America/Bahia`. "Now" is 2026-12-19T15:00 (a Saturday), the clock at the destination, unless a scenario says otherwise.

"The AI" is the language model the API asks to read the family's words. In every scenario, what the AI makes of a message is an example of a good reading: the unit tests replace the AI with fixed answers (Principle VIII), and SC-001 measures the real one.

### User Story 1 - Create an appointment by message, with confirmation (Priority: P1)

From a trip, a family member opens the chat and writes, the way they would tell a relative, one appointment to add: "jantar amanhã às 20h no restaurante Amado". The chat shows the appointment it understood, in a card with what, when, where and the trip. The family member checks it and taps "Salvar", or fixes it with "Mudar algo" in the usual form, already filled, or drops it with "Cancelar". Only "Salvar", or saving the form, adds it to the trip, exactly as if it had been typed in the usual form. When the chat cannot answer, the screen offers "Tentar de novo" and "Abrir formulário", so the family is never stuck.

**Why this priority**: it is the feature. Filling the form, with its type picker and its date and time fields, is the hardest part of the app for the owner's parents. One sentence in Portuguese is not. A model can misread a sentence, and a wrong appointment found at the airport costs more than one extra tap (Principle IV), so nothing is saved without confirmation. The parents cannot tell a slow network from a failure, so the screen always offers a way out.

**Independent Test**: with the example trip, send "jantar amanhã às 20h no restaurante Amado", check the card, tap "Salvar", and check that the trip view lists the dinner on 2026-12-20 and that nothing was saved before the tap. Then get another proposal and cancel it, and make the AI fail and use "Tentar de novo".

**Acceptance Scenarios**:

1. **Given** the example trip, **When** a family member sends "jantar amanhã às 20h no restaurante Amado", **Then** the answer brings a proposal of the type meal or tour, titled "Jantar no Restaurante Amado", from 2026-12-20T20:00 to 2026-12-20T21:00, with the place "Restaurante Amado", and the app shows the card of FR-020: "Jantar no Restaurante Amado", "Refeição ou passeio", "Domingo, 20/12, das 20:00 às 21:00", "Restaurante Amado", "Férias de dezembro".
2. **Given** that proposal, **When** the family member taps "Salvar", **Then** the app sends it, unchanged, as the usual request to add an appointment to the trip (feature #4), and the dinner is in the trip view on 2026-12-20. The chat says "Pronto! O compromisso foi salvo.".
3. **Given** the proposal was shown, **When** the saved data is inspected before "Salvar" is tapped, **Then** no appointment, no proposal and no message has been saved.
4. **Given** the example trip, **When** they send "passeio de barco segunda das 9h às 13h, saída do Terminal Náutico, reserva BB-552", **Then** the proposal is from 2026-12-21T09:00 to 2026-12-21T13:00, with the place "Terminal Náutico" and the booking code "BB-552".
5. **Given** the example trip, **When** they send "pousada Mar Azul do dia 28 ao dia 30", with no times, **Then** the proposal is a lodging from 2026-12-28T14:00 to 2026-12-30T12:00: check-in at 14:00 and check-out at 12:00, the usual times in Brazil.
6. **Given** the example trip, **When** they send "voo de volta dia 3 às 15h", a day without a month, **Then** the proposal is a flight or transport from 2027-01-03T15:00 to 2027-01-03T16:00, on the trip's day that matches it.
7. **Given** the trip has not started, on 2026-12-07, **When** they send "jantar no sábado às 20h", **Then** the proposal is on 2026-12-19, the first Saturday of the trip, not on 2026-12-12.
8. **Given** the phone and the server are on other time zones and clocks than the destination, **When** the same message is sent, **Then** the proposal's dates and times are the same: "hoje", "amanhã" and weekdays are read from the API's clock at the trip's time zone.
9. **Given** the dinner proposal, **When** the family member taps "Mudar algo", **Then** the app opens the usual new-appointment form of the trip with every field of the proposal filled in, and nothing has been saved.
10. **Given** that form, **When** they change the start to 20:30 and save it, **Then** the trip has the dinner from 20:30, through the usual request to add an appointment, with its usual rules and refusals. The card now shows 20:30, and the chat says "Pronto! O compromisso foi salvo.".
11. **Given** that form, **When** they leave it without saving, **Then** they are back in the chat with the card and its three buttons, and nothing has been saved.
12. **Given** a proposal, **When** they tap "Cancelar", **Then** the trip is unchanged, the card loses its buttons, and the chat says "Tudo bem, não salvei nada.".
13. **Given** a proposal, **When** they leave the chat screen without tapping anything, **Then** the app asks "Sair sem salvar o compromisso?" with "Sair" and "Continuar". "Continuar" keeps the chat as it was; "Sair" saves nothing, and the next time the chat opens it is empty.
14. **Given** a proposal, **When** "Salvar" is tapped and the save is refused, for instance with `APPT-005` because another trip has an appointment at that time, **Then** the chat shows that refusal's message, the card keeps its buttons, and nothing was saved.
15. **Given** a proposal, **When** "Salvar" is tapped twice in a row, **Then** only one appointment is added: the buttons stop answering from the first tap until the save ends.
16. **Given** the example trip, **When** they send "jantar amanhã no Amado", with no time, **Then** no proposal is shown, and the chat says "Faltou a hora. Escreva o compromisso de novo, com a hora.".
17. **Given** the example trip, **When** they send "pousada Mar Azul dia 28", with no last day, **Then** no proposal is shown, and the chat says "Faltou o último dia da hospedagem. Escreva de novo, com o primeiro e o último dia.".
18. **Given** the example trip, **When** they send "jantar dia 10 de janeiro às 20h", a day outside the trip, **Then** no proposal is shown, and the chat says "Esse dia fica fora da viagem, que vai de 17/12/2026 a 03/01/2027. Escreva o compromisso de novo, com um dia da viagem.".
19. **Given** the example trip, **When** they send "apaga o jantar de amanhã", "o que temos amanhã?" or "pousada e jantar no sábado às 20h", **Then** no proposal is shown, and the chat says "Eu só crio um compromisso novo de cada vez. Para ver, mudar ou apagar compromissos, use a tela da viagem.".
20. **Given** the AI answers something that is not a reading the API can use, **When** a message is sent, **Then** no proposal is shown, and the chat says "Não entendi direito. Escreva o compromisso de outro jeito, por exemplo: jantar amanhã às 20h no restaurante Amado.".
21. **Given** the AI service is unavailable, out of its quota, not configured, or takes more than 15 seconds, **When** a message is sent, **Then** the answer is the refusal `CHAT-001`, and the chat shows its message with the buttons "Tentar de novo" and "Abrir formulário". "Tentar de novo" sends the same message again, with no typing.
22. **Given** the phone has no signal, or no answer comes within 20 seconds, **When** a message is sent, **Then** "Pensando…" gives way to "Sem internet agora. Confira a conexão e tente de novo." with the same two buttons, and the message is kept.
23. **Given** more than 10 chat requests came from the same IP address within a minute, **When** the next one is sent, **Then** it is refused with `REQ-001`, and the AI is not called.

---

### User Story 2 - The chat asks what it is missing (Priority: post-trip)

Not part of this delivery. When the message leaves out something the appointment needs, or can be read in two ways, the chat asks one short question, and the family member answers in the same conversation, as they would to a person, or corrects a proposal by typing ("não, é às 21h").

**Why post-trip**: User Story 1 already answers an incomplete message, by naming what is missing and asking for the sentence again. A conversation needs the request to carry the earlier messages, which the deadline of 2026-12-12 does not leave room for.

**What it adds** (to specify again when it is picked up):

- the request carries the conversation as a new optional detail: the earlier messages, each with who wrote it and its text, with at most 20 messages, the app sending only the newest 20. The family's refused messages stay in it; refusal bubbles, "Pensando…" and the app's own messages are never sent. After "Salvar" or "Cancelar", the conversation starts again;
- the fixed messages of FR-010 become questions: "O que é o compromisso?", "Para qual dia é?", "Que horas começa?", "Até que dia?", and the answer is read with the earlier messages;
- when the message can be read in two ways, such as "café amanhã às 8", the AI asks its own short question, in Brazilian Portuguese, at most 300 characters, instead of picking the likelier reading;
- a correction typed while a card has its buttons brings the proposal again, changed.

**Acceptance Scenarios**:

1. **Given** the example trip, **When** a family member sends "jantar amanhã no Amado", **Then** the chat asks "Que horas começa?"; **When** they answer "20h", **Then** the proposal is the dinner from 2026-12-20T20:00 to 2026-12-20T21:00.
2. **Given** the example trip, **When** they send "pousada Mar Azul dia 28", **Then** the chat asks "Até que dia?"; **When** they answer "dia 30", **Then** the proposal is the lodging from 2026-12-28T14:00 to 2026-12-30T12:00.
3. **Given** a proposal was shown, **When** they write "não, é às 21h", **Then** the next answer brings the proposal again with the start at 21:00, and the earlier card loses its buttons.

---

### User Story 3 - Replies that say why the chat cannot help (Priority: post-trip)

Not part of this delivery. Instead of the one fixed message of User Story 1 (scenario 19), each case gets its own reply: a change or a deletion points to the trip screen's edit, a question about the trip points to the day's plan, and several appointments in one message are proposed one after the other.

**Why post-trip**: the one fixed message of User Story 1 already tells the family what to do in every case. Tailored replies, and several proposals per message, add a little comfort for more work than the deadline allows.

**Acceptance Scenarios**:

1. **Given** the example trip, **When** a family member sends "apaga o jantar de amanhã", **Then** no proposal is shown, and the chat says that changes and deletions are made in the trip screen.
2. **Given** the example trip, **When** they send "o que temos amanhã?", **Then** no proposal is shown, and the chat says that the day's plan is in the trip screen.
3. **Given** the example trip, **When** they send "pousada e jantar no sábado às 20h", **Then** the chat proposes the first one and, once it is saved or cancelled, the second.

---

### Edge Cases

All of these apply to User Story 1.

- **Which trip**: the chat belongs to the trip it was opened from, sent by the app with every message. There is no trip picker in the chat. A trip identifier that does not exist, or a malformed one, is refused with `TRIP-001`.
- **One message at a time**: each message is read on its own, with nothing before it. A message typed while a card still has its buttons removes them and is read on its own too.
- **Reading dates and times**: the AI only reports what the message says. The API applies the rules below, in code, and unit tests cover each one (FR-007, FR-010):
  - "Hoje", "amanhã" and "depois de amanhã" count from today at the destination: the API's clock read once per request, in the trip's time zone, as Today reads it (feature #5).
  - A weekday is the next one from today, today excluded: on Saturday 2026-12-19, "sábado" is 2026-12-26. For a trip that has not started, it is the first one from the trip's first day on, that day included: on 2026-12-07, "sábado" is 2026-12-19, not 2026-12-12.
  - A day without a month or year is the trip's day with that number. A day that matches two days of a trip longer than a month is the first one from today on, or from the trip's first day for a trip that has not started.
  - A start time is required, except for a lodging. With no end time, the end is 1 hour after the start, but no later than 00:00 after the trip's last day; for an appointment that is not a lodging, an end day with no end time changes nothing.
  - An end time with no end day is on the start's day, or on the next day when it is not after the start: "das 22h à 1h" ends at 01:00 of the next day.
  - A day said for the end counts from the start's day, not from today: a weekday is the first one from the start's day on, or the first one after it for a lodging, and a day without a month is the first day of the trip with that number from the start's day on. On 2026-12-19, "pousada de sábado a segunda" runs from 2026-12-26T14:00 to 2026-12-28T12:00.
  - A day without a month that no day of the trip matches, for the start or the end, gets the message for a day outside the trip (FR-009).
  - A lodging needs its first and last day. With no check-in time it checks in at 14:00, and with no check-out time it checks out at 12:00, each on its own: "check-in dia 28 às 15h, saída dia 30" runs from 2026-12-28T15:00 to 2026-12-30T12:00.
  - A time that can be read in two ways, such as "café amanhã às 8", takes the likelier reading for the activity. The card shows it, and "Mudar algo" fixes it.
  - A time in the past is proposed as asked: the family may register something already done.
  - No Brazilian zone has daylight saving time since 2019. Should a trip fall on a change of the clock, the usual rules of feature #4 apply when the proposal is checked.
- **What the AI may fill**: the type and the title always; the start and the end; and the place, address, booking code, notes and link only when the message says them. It never invents a detail the family did not write.
- **Only fixed texts**: every message the family reads in the chat is one of the fixed texts of this spec. The AI writes none of them, so no message in English or with technical words can reach the screen. Only the proposal's title and details come through the AI, taken from the family's own words.
- **A proposal that breaks a rule**: before it is shown, the proposal goes through the rules of adding an appointment (feature #4, FR-004 to FR-010, and `APPT-005` of feature #5), without saving it. One whose type, title or times break a rule is never shown, and the chat says what to change (FR-009). An optional detail that breaks its rule is only left out.
- **The proposal is not a reservation**: a proposal checked and shown can still be refused when it is saved, if the trip or another one changed in between. The save then gives the usual refusal of feature #4 or #5.
- **Two family members at once**: each has their own chat on their own phone. Nothing of a chat is saved, so two chats never see each other.
- **Long or odd messages**: a message has at most 500 characters. Emoji and accents are accepted. A proposal's texts follow the limits of feature #4: a title longer than 100 characters is never proposed.
- **What the AI never receives**: email addresses, login codes, tokens, identifiers, other trips, the trip's existing appointments, and the API key. It receives only the message, today's date, weekday and time at the destination, and the trip's name, destination, dates and time zone (Principle IV).

## Requirements _(mandatory)_

### Functional Requirements

These cover User Story 1, the delivery. User Stories 2 and 3 list what they would add.

- **FR-001**: Only logged-in family members can use the chat. A request without a valid session is refused with `AUTH-003` before any data is read or the AI is called.
- **FR-002**: Every logged-in family member can use the chat on any trip. There are no owners, roles or per-trip participants.
- **FR-003**: The chat is one request on a trip, `POST /trips/{id}/chat`, that carries one detail, the family's message, and nothing else: a text of 1 to 500 characters after removing the whitespace around it. A missing, empty or whitespace-only message, a longer one, or any other detail is refused with `VAL-001`, every problem named in one refusal.
- **FR-004**: The answer has a message for the family, in Brazilian Portuguese, and at most one proposal. With a proposal, the message is "Confira o compromisso e toque em Salvar.".
- **FR-005**: A proposal holds the details of the usual request to add an appointment (feature #4), with the same names and formats: the type, the title, the start and the end, in `YYYY-MM-DDTHH:MM` as the clock at the destination, and the place, address, booking code, notes and link it has. The answer also carries the trip's time zone. The app can send a proposal, as it came, as the request to add it.
- **FR-006**: The chat never creates, changes or deletes any data, the trip's or its own. An appointment is added only by the usual request to add an appointment, sent by the app when the family member taps "Salvar" or saves the form of "Mudar algo", under every rule and refusal of features #4 and #5 (Principle IV).
- **FR-007**: The proposal is read in the trip's time zone, from the API's clock read once per request. The API, not the AI, turns relative days, weekdays and days without a month into dates, and fills a missing end or lodging time, by the rules of the edge cases ("Reading dates and times"). The phone's time zone and clock never change it.
- **FR-008**: The chat proposes only one new appointment per message. A request to change or delete an appointment, a question about the trip, several appointments in one message, or anything else that is not one new appointment gets, with no proposal, the message "Eu só crio um compromisso novo de cada vez. Para ver, mudar ou apagar compromissos, use a tela da viagem.".
- **FR-009**: Before answering, the API checks a proposal against the rules of adding an appointment, without saving it. A proposal that breaks one is not shown; the message is instead:
  - outside the trip's dates: "Esse dia fica fora da viagem, que vai de DD/MM/AAAA a DD/MM/AAAA. Escreva o compromisso de novo, com um dia da viagem.";
  - at a time of an appointment of another trip: "Nesse horário já tem um compromisso de outra viagem. Escreva o compromisso de novo, com outro horário.";
  - any other rule of the type, the title, the start or the end: "Não entendi direito. Escreva o compromisso de outro jeito, por exemplo: jantar amanhã às 20h no restaurante Amado.".

  An optional detail (place, address, booking code, notes or link) that breaks its rule is left out, and the proposal is still shown; a link that starts with "www." gets "https://" in front instead.

- **FR-010**: When the message lacks something a proposal needs, the answer, with no proposal, names the first thing missing, in this order:
  - what it is: "Faltou dizer o que é o compromisso. Escreva de novo, por exemplo: jantar amanhã às 20h no restaurante Amado.";
  - the day: "Faltou o dia. Escreva o compromisso de novo, com o dia.";
  - the start time, except for a lodging: "Faltou a hora. Escreva o compromisso de novo, com a hora.";
  - a lodging's last day: "Faltou o último dia da hospedagem. Escreva de novo, com o primeiro e o último dia.".
- **FR-011**: When the AI's key is missing, or the AI cannot be reached, refuses for its quota, fails, or does not answer within 15 seconds, the request is refused with `CHAT-001`. Nothing is retried in the background, and nothing is saved (Principle VII).
- **FR-011a**: An answer of the AI that the API cannot use, such as one that does not follow the expected shape, is not a refusal: the chat gives the last message of FR-009 ("Não entendi direito…").
- **FR-012**: The chat allows at most 10 requests per minute, tighter than the global limit, to spare the AI's quota. It is counted as the API's throttling already counts: per IP address and in each running instance, so it is a best effort, and the provider's own quota refusal becomes `CHAT-001` (FR-011). Beyond it, requests are refused with `REQ-001` and the AI is not called.
- **FR-013**: Only the backend talks to the AI. Its key lives only in the backend's configuration and never appears in an answer, a log or the app. It is optional at boot: a missing key logs a warning, as an empty allow list does, and every chat request is refused with `CHAT-001`, while the rest of the API keeps working. The AI receives only what the edge cases list, and logs never hold the messages' texts (Principles II and IV). The provider is Groq's free plan, whose terms forbid training on the messages, with Zero Data Retention turned on for the family's organization (see Assumptions).
- **FR-014**: Every text the family sees is in Brazilian Portuguese. Every message of the chat is one of the fixed texts of this spec or a refusal of the catalog: the AI writes no message. The proposal's title and details come from the family's own words, and the card lets them change any of it.
- **FR-015**: Every refusal comes from the error catalog, with a stable identifier and a message in Brazilian Portuguese (see Refusals below), in this order: `REQ-001`, `AUTH-003`, `VAL-001`, `TRIP-001`, `CHAT-001`. The throttling runs before the session check, as for every endpoint.

### What the family sees

The chat screen lives in the app, which is not in this repository. These requirements say how it looks so the API answers what it needs; the app follows them.

- **FR-016**: The entry. The trip screen and Today, when Today shows a trip, have a button "Criar compromisso por mensagem", the whole width of the screen, at the top, above the usual button to add an appointment. It opens the chat for that trip.
- **FR-017**: The chat screen, from top to bottom:
  - a header with "Novo compromisso" and the trip's name;
  - the messages: the family member's on the right and the chat's on the left, in bubbles of different colors;
  - at the bottom, a text box that reads "Escreva aqui o compromisso" and a button "Enviar".
- **FR-018**: The opening. An empty chat starts with one message of the chat, written by the app, with no request: "Me diga um compromisso do seu jeito. Por exemplo: jantar amanhã às 20h no restaurante Amado.".
- **FR-019**: Waiting and failing.
  - While an answer is on its way, the chat shows "Pensando…" in a bubble on the left, and "Enviar" does not answer.
  - A refusal replaces it with the refusal's message in a bubble on the left.
  - With no answer after 20 seconds, or on a network error, the app stops waiting and shows "Sem internet agora. Confira a conexão e tente de novo.".
  - Below that message and below `CHAT-001`, two buttons, like those of the card: "Tentar de novo", which sends the same message again, and "Abrir formulário", which opens the trip's usual new-appointment form, empty. The family never has to type the message again.
- **FR-020**: The card. A proposal is shown below its message as a card, with one line each, label in bold:
  - "O quê": the title;
  - "Tipo": the type in Portuguese ("Voo ou transporte", "Hospedagem", "Refeição ou passeio" or "Horário livre");
  - "Quando": the weekday and date, then the times, such as "Domingo, 20/12, das 20:00 às 21:00", or "Segunda, 28/12, 14:00, até quarta, 30/12, 12:00" when it ends on another day;
  - "Onde": the place, then the address, only those it has;
  - "Viagem": the trip's name;
  - then the booking code, notes and link it has, as "Label: value", as in the PDF (feature #6).
- **FR-021**: The buttons. Below the card, three buttons, one per line, the whole width of the card: "Salvar", the main one, in the app's main color; "Mudar algo"; "Cancelar".
- **FR-021a**: Sizes. Every text of the chat, bubbles, card, text box and buttons, is at least 18 sp and grows with the phone's font size setting. Every button of the chat and the entry button are at least 56 dp tall.
- **FR-022**: After the card. "Salvar", saving the form of "Mudar algo", or "Cancelar" removes the card's buttons and adds the chat's message "Pronto! O compromisso foi salvo." or "Tudo bem, não salvei nada.". After a save through "Mudar algo", the card shows the values saved, not those proposed. A new message typed while a card still has its buttons removes them.
- **FR-023**: Leaving. The messages live only on the screen. Leaving it, or closing the app, discards them. When a card still has its buttons, leaving first asks "Sair sem salvar o compromisso?" with "Sair" and "Continuar".

### Refusals

| Refusal                                                         | Identifier | Message (pt-BR)                                                                                                                                                     |
| --------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No session, or an invalid or expired one                        | `AUTH-003` | "Sessão inválida. Entre de novo."                                                                                                                                   |
| Too many chat requests in a minute                              | `REQ-001`  | "Muitas requisições. Aguarde um minuto e tente novamente."                                                                                                          |
| The message is missing or invalid, or an unknown detail is sent | `VAL-001`  | One message per problem, all listed together. For example: "Escreva uma mensagem.", "A mensagem pode ter até 500 caracteres.", "O campo historico não é permitido." |
| The trip does not exist                                         | `TRIP-001` | "Viagem não encontrada."                                                                                                                                            |
| The AI is not configured, unavailable, out of quota or too slow | `CHAT-001` | "Não consegui responder agora. Tente de novo daqui a pouco ou crie o compromisso pelo formulário."                                                                  |

`AUTH-003`, `REQ-001`, `VAL-001` and `TRIP-001` already exist and keep their messages. `CHAT-001` is new. The refusals of saving a proposal are those of adding an appointment (features #4 and #5).

### Key Entities

- **Message** (not stored): the family member's sentence, sent with the trip in one request.
- **Proposal** (not stored): an appointment the chat understood, with the details of the request to add an appointment, checked against its rules, shown for confirmation and saved only by that request.
- **Trip** (from feature #3): its name, destination, dates and time zone frame the reading of dates and times.
- **Appointment** (from feature #4): what a confirmed proposal becomes, through the usual request.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: For a fixed list of 20 messages written the way the family writes, kept with the tests, the real AI gives the right answer for at least 18: the right type, day, start and end, or the right message when something is missing or the message is not one new appointment. Checked locally before the delivery.
- **SC-002**: No appointment is ever added without a tap on "Salvar" or a save of the form: after any number of chat requests, the trips and appointments are unchanged.
- **SC-003**: Measured locally, 9 answers in 10 arrive in under 5 seconds, and none takes more than 15 seconds before `CHAT-001`.
- **SC-004**: With a complete message, an appointment is saved with one message and one tap.
- **SC-005**: No answer carries text in English, and no refusal carries an identifier outside the catalog.
- **SC-006**: The AI's key appears in no answer, no log and no file of the app.
- **SC-007**: The chat costs nothing: it runs on Groq's free plan, with no card. A paid provider is used only after an amendment to the constitution.

## Assumptions

- **Audience**: the family members on the allow list, already able to log in. No new access rules.
- **Only new appointments**: the constitution's stretch goal also mentions answering questions about the trip. This feature only creates appointments: questions, changes and deletions get the message of FR-008.
- **The chat belongs to a trip**: since trips never overlap (feature #5), the trip the chat was opened from is the one the family means. Picking or switching trips in the chat is out of scope.
- **Nothing is stored**: each message is read on its own, and the screen's messages are lost when it closes. There is no history, no list of chats, and nothing to clean up (Principle II, and the issue's "fora do escopo").
- **Confirmation is the usual request**: "Salvar" and the form of "Mudar algo" use the request that already adds appointments. No new write path exists, so the rules of features #4 and #5 hold as they are.
- **Default times**: 1 hour for an appointment with no end, and 14:00 to 12:00 for a lodging with no times. The card shows them, so the family sees and changes them.
- **Voice**: the family can dictate with the phone keyboard's microphone; the chat receives text either way. Voice inside the app is out of scope.
- **The AI service: Groq's free plan**, reached from the backend only, through Groq's OpenAI-compatible API (`https://api.groq.com/openai/v1`, chat completions), so the OpenAI SDK works with a different base URL. What Groq's documentation says, as read on 2026-12-07:
  - **No card**: the billing FAQ asks for a payment method only to upgrade to the paid plan. No page states outright that the free key needs none, so the owner confirms it when creating the organization's key, before the first task.
  - **Free limits**: they apply to the whole organization, so the three family members share them. The rate-limits page lists, for `openai/gpt-oss-20b` and `openai/gpt-oss-120b`, 30 requests per minute, 1,000 per day, 8,000 tokens per minute and 200,000 per day. The page does not name the plan of that table, but the models page gives the paid Developer plan far higher limits (1,000 requests and 250,000 tokens per minute), so these are read as the free ones. The plan checks them on the organization's limits page. Over a limit, Groq answers HTTP 429 with a `retry-after` header, which becomes `CHAT-001`.
  - **Training**: the Services Agreement (section 4.2, last modified 2026-06-22) does not permit Groq to use inputs or outputs to train or fine-tune any model, unless the customer allows it.
  - **Retention**: by default Groq keeps no inputs or outputs of inference requests. It may log them only to troubleshoot reliability problems or investigate suspected abuse, for up to 30 days. Zero Data Retention, open to every customer in the Data Controls settings, turns that off, and it is turned on for the family's organization.
  - **Human review**: the documentation neither promises nor rules it out. Access is limited to staff supporting the service, for the cases above, and Zero Data Retention leaves nothing logged to review.
  - **Where**: retained data stays in the United States, on Google Cloud.
  - **Models**: Llama 3.x, Llama 4, Qwen3-32B and Kimi K2 are shut down. `openai/gpt-oss-20b` and `openai/gpt-oss-120b` are production models with strict structured outputs and no deprecation notice. The plan picks one.
  - **Sources**: console.groq.com/docs/rate-limits, /docs/your-data, /docs/openai, /docs/structured-outputs, /docs/models, /docs/deprecations, /docs/billing-faqs, /docs/legal/services-agreement and /docs/legal/customer-data-processing-addendum.
- **The documented alternative: OpenAI's paid API**, called through the same OpenAI SDK, up to R$50 with a spending cap at the provider. Principle VII forbids a paid service or one that asks for a card, so it is used only after an amendment to the constitution, in its own pull request merged by the owner. It is not part of this delivery.
- **A new configuration value**: the AI's key, optional at boot with a warning when missing, documented in the example environment file, and set in production before the merge that ships the chat.
- **No schema change**: nothing is stored, so no migration is needed, which fits the cut-off of 2026-12-13.
- **In production by 2026-12-12**: User Story 1, as a new feature, ships before the cut-off (Principle III). The app's chat screen ships in the APK installed by 2026-12-15.
- **Contract**: one new endpoint. Nothing is renamed or removed, so the installed app keeps working (Principle V). The conversation of User Story 2 would be an added, optional detail.
- **Out of scope**: editing or deleting appointments through the chat, questions about the trip, conversation history, several appointments per message, picking the trip in the chat, voice inside the app, images and attachments. Post-trip: User Stories 2 and 3.
- **Dependencies**: trips (#3), appointments (#4) and Today (#5), whose clock and cross-trip rule the chat uses, all merged.
