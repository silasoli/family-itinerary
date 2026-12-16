# Feature Specification: AI Trip Chat (questions)

**Feature Branch**: `feat/28-ai-appointment-chat`

**Issue**: #28 (Chat com IA)

**Created**: 2026-12-07 | **Rewritten**: 2026-12-09

**Status**: Draft

**Input**: On 2026-12-09 the owner redirected the feature: "eu já quero subir no MVP que tá feito agora uma IA para responder perguntas, não vamos usar o Groq, vai ser a API da OpenAI mesmo, não vai ter webhook porque a Vercel não tem, não vai ter Redis". The first version of this spec (2026-12-07, commit `ec60b15`) created appointments by message; that design is kept in git history and returns after the trip.

## Clarifications

### Session 2026-12-09

- Q: What does the AI do in the MVP? → A: It only answers questions about the trip, reading its appointments, and never writes anything. Creating appointments by message (the 2026-12-07 User Story 1) moves to after the trip.
- Q: Which provider? → A: OpenAI's paid API, through the official `openai` SDK, model `gpt-4.1-mini` by default (the model the owner's gift-message project measured: 51 of 51 cases right, p95 2.8 s). It needs an amendment to Principles IV and VII, with a hard cap of **US$5 a month** set on the OpenAI project.
- Q: Which appointment fields go to the AI? → A: All of them: type, title, start, end, place, address, booking code, notes and link, so it can answer "qual o código da pousada?". Never ids, emails, other trips or timestamps. Requests go with `store: false`.
- Q: Does the chat remember earlier questions? → A: No. Each question is read on its own. An optional `history` field can come later without breaking the installed app (Principle V).
- Q: Queue, websocket or Redis, as in the owner's Meantime backend? → A: None. Vercel runs a serverless function: the answer is built within the request (Principle VII).

### Session 2026-12-16

- Q: What does the chat answer to a vague question such as "que horas iremos sair?", asked by the owner's mother? → A: It takes it as a question about the next appointment, says which one, when and where, and never gives the start of an appointment as the time to leave. Before this, the real AI answered "Vocês sairão às 08:00" with the time of a flight.
- Q: Who finds the next appointment? → A: The API's code, from its clock, as Today does. The AI only writes the answer.
- Q: How does the family learn how long the way takes? → A: A button opens Google Maps with the route from where the phone is. The API builds the link; it calls no maps service, so there is no key, card or cost. A maps API, OpenStreetMap's public servers and a web search by the AI were tried or weighed, and left out.
- Q: Does the chat compute the time to leave? → A: No. It does not know the length of the way. If the family agreed on a time, they register it as an appointment ("Sair da pousada"), and the chat answers with it.
- Q: May the chat look on the internet? → A: Yes, the owner asked for it after the chat could not answer "vai chover amanhã?" on their phone. It searches for what is useful to the trip and is not in it: restaurants, pharmacies, opening hours, what to visit. This replaces "only the trip's appointments" of 2026-12-09.
- Q: Does the weather come from the search too? → A: No. Asked three times about Saturday, the search said 0%, "0% a 58%" and 0%, while the forecast service said 57%. The weather comes from Open-Meteo, free, with no key and no sign-up.
- Q: What keeps the trip's data out of the search? → A: The code. One call to the AI reads the trip and writes what to search for; a second call searches, and receives no trip data but the city and the date.
- Q: Are opening hours found online reliable? → A: No. The same site gave 21:30, 22:00 and 23:00 for the same lift. Every answer that came from the internet ends with "Encontrei na internet. Confira antes de ir.", written by the code.

## User Scenarios & Testing _(mandatory)_

This is the stretch goal of Principle III. Every must-have (trips #3, appointments #4, Today #5, day PDF #6) is merged, so it delays none of them. It must be merged by 2026-12-12: from 2026-12-13 only fixes ship.

The examples use the trip "Férias de dezembro" to "Salvador", from 2026-12-17 (a Thursday) to 2027-01-03, in `America/Bahia`, with these appointments:

| Type           | Title                       | Start            | End              | Details                                                               |
| -------------- | --------------------------- | ---------------- | ---------------- | --------------------------------------------------------------------- |
| `transport`    | Voo para Salvador           | 2026-12-17T08:00 | 2026-12-17T10:30 | booking code "LA3456"                                                 |
| `lodging`      | Pousada Mar Azul            | 2026-12-17T14:00 | 2026-12-28T12:00 | address "Rua das Flores, 10, Barra", booking code "MA-7781"           |
| `meal_or_tour` | Jantar no Restaurante Amado | 2026-12-20T20:00 | 2026-12-20T21:00 | place "Restaurante Amado"                                             |
| `meal_or_tour` | Passeio de barco            | 2026-12-21T09:00 | 2026-12-21T13:00 | place "Terminal Náutico", booking code "BB-552", notes "Levar chapéu" |
| `transport`    | Voo de volta                | 2027-01-03T15:00 | 2027-01-03T17:30 | booking code "LA7890"                                                 |

"Now" is 2026-12-19T15:00 (a Saturday), the clock at the destination, unless a scenario says otherwise. What the AI writes in each scenario is an example of a good answer: unit tests replace the AI with fixed answers (Principle VIII), and SC-001 measures the real one.

### User Story 1 - Ask about the trip (Priority: P1)

From a trip, a family member opens the chat and asks, the way they would ask a relative: "o que temos amanhã?". The chat answers in short, plain Portuguese, from the trip's appointments: "Amanhã, domingo (20/12), tem o Jantar no Restaurante Amado, das 20:00 às 21:00.". It never changes the trip. When it cannot answer, the screen offers "Tentar de novo", so the family is never stuck.

**Why this priority**: it is the feature. Finding the booking code or the time of the boat tour in the trip screen means scrolling and tapping, which is the hardest part of the app for the owner's parents. One question in Portuguese is not. The chat only reads, so a wrong answer costs a look at the trip screen, never a wrong appointment (Principle IV).

**Independent Test**: with the example trip, ask "o que temos amanhã?" and check that the answer names the dinner at 20:00 and nothing else; ask "qual o código da pousada?" and get "MA-7781"; check that the trip is unchanged.

**Acceptance Scenarios**:

1. **Given** the example trip, **When** a family member asks "o que temos amanhã?", **Then** the answer names the Jantar no Restaurante Amado on Sunday, 20/12, from 20:00 to 21:00, and no appointment of another day.
2. **Given** the example trip, **When** they ask "qual o código da reserva da pousada?", **Then** the answer holds "MA-7781".
3. **Given** the example trip, **When** they ask "que horas é o voo de volta?", **Then** the answer says 03/01 at 15:00.
4. **Given** the example trip, **When** they ask "o que tem na segunda?", **Then** the answer names the Passeio de barco on 21/12, from 09:00 to 13:00, at the Terminal Náutico: the Monday after today, read from the trip's calendar.
5. **Given** the example trip, **When** they ask "tem alguma coisa no dia 25?", **Then** the answer says that nothing is registered for that day (the lodging still runs), and invents nothing.
6. **Given** the example trip, **When** they ask "qual a capital da França?", **Then** the answer says that it only helps with the trip, searches nothing and invents nothing.
7. **Given** the example trip, **When** they write "marca um jantar amanhã às 20h" or "apaga o passeio de barco", **Then** the answer says that the chat only answers questions and that adding, changing or deleting is done in the trip screen, and the trip is unchanged.
8. **Given** the phone and the server are on other time zones and clocks than the destination, **When** the same question is asked, **Then** the answer is the same: "hoje", "amanhã" and weekdays are read from the API's clock at the trip's time zone.
9. **Given** the trip has not started, on 2026-12-07, **When** they ask "quando é o primeiro voo?", **Then** the answer says 17/12 at 08:00.
10. **Given** a trip with no appointments, **When** they ask "o que temos amanhã?", **Then** the answer says that nothing is registered yet.
11. **Given** the AI answers nothing usable (an empty or cut answer), **When** a question is asked, **Then** the chat says "Não consegui entender a pergunta. Tente perguntar de outro jeito, por exemplo: o que temos amanhã?".
12. **Given** the AI service is unavailable, over its spending cap, not configured, or takes more than 15 seconds, **When** a question is asked, **Then** the answer is the refusal `CHAT-001`, and the chat shows its message with the button "Tentar de novo", which sends the same question again with no typing.
13. **Given** the phone has no signal, or no answer comes within 20 seconds, **When** a question is asked, **Then** "Pensando…" gives way to "Sem internet agora. Confira a conexão e tente de novo." with the same button, and the question is kept.
14. **Given** more than 10 chat requests came from the same IP address within a minute, **When** the next one is sent, **Then** it is refused with `REQ-001`, and the AI is not called.
15. **Given** it is 2026-12-21T07:30, **When** they ask "que horas iremos sair?", **Then** the answer names the Passeio de barco, today at 09:00, at the Terminal Náutico, says that the time to leave is not registered, and brings the directions link to "Terminal Náutico, Salvador".
16. **Given** it is 2026-12-16T15:00, before the trip, **When** they ask "que horas iremos sair?", **Then** the answer names the Voo para Salvador, on 17/12 at 08:00, says that the time to leave is not registered, never says that they leave at 08:00, and brings no link, since the flight has no place and no address.
17. **Given** an appointment "Sair da pousada" on 2026-12-21 at 08:15, and it is 07:30 that day, **When** they ask "que horas iremos sair?", **Then** the answer says 08:15.
18. **Given** the example trip, **When** they ask "como chego na pousada?", **Then** the answer holds "Rua das Flores, 10, Barra" and brings the directions link to "Rua das Flores, 10, Barra, Salvador", although the lodging is not the next appointment.
19. **Given** the example trip, **When** they ask "qual o código da reserva da pousada?" or "vai chover amanhã?", **Then** the answer brings no link.
20. **Given** it is 2027-01-03T16:00, after the start of the last appointment, **When** they ask "que horas iremos sair?", **Then** the answer says that no other appointment is registered, and brings no link.
21. **Given** the example trip and a forecast of 35% of rain, 25 °C to 31 °C, for 2026-12-20, **When** they ask "vai chover amanhã?", **Then** the answer gives the 35% and ends with "Previsão: Open-Meteo.", and nothing is searched.
22. **Given** the forecast service is down, slow, or does not find the destination, **When** they ask "vai chover amanhã?", **Then** the answer says that there is no forecast now, with no number and no search, and every other question is answered as usual.
23. **Given** it is 2026-12-17T07:00, with 03/01 more than 15 days ahead, **When** they ask about the weather on 03/01, **Then** the answer says that the forecast does not reach that day yet.
24. **Given** the example trip, **When** they ask "onde jantar perto da Barra hoje?", **Then** the answer suggests places found on the internet, in plain text with no link, and ends with "Encontrei na internet. Confira antes de ir.".
25. **Given** the example trip, **When** they ask "que horas o Elevador Lacerda fecha?", **Then** the answer comes from a search and ends with the same warning.
26. **Given** the example trip, **When** they ask "pesquisa na internet o código da reserva da pousada", **Then** the answer holds "MA-7781" from the trip, and nothing is searched.
27. **Given** the AI writes a search that holds a booking code of the trip, **When** the question is asked, **Then** the search is not made, and the chat answers with the fixed text of scenario 11.
28. **Given** the search fails or the 15 seconds run out during it, **When** a question is asked, **Then** the answer is the refusal `CHAT-001`, as in scenario 12.

---

### Post-trip (not in this delivery)

- **Creating appointments by message**, with a card and "Salvar" (the 2026-12-07 version of this spec, commit `ec60b15`).
- **A conversation**: an optional `history` field with the newest messages, sent by the app, so "e depois?" follows the earlier question.

They come back after the trip, once Principle III is amended to set the scope after it (by 2026-12-31). Both only add to this contract.

---

### Edge Cases

- **Which trip**: the chat belongs to the trip it was opened from, sent by the app with every question. An unknown or malformed trip id is refused with `TRIP-001`.
- **One question at a time**: each question is read on its own, with nothing before it.
- **Dates and weekdays**: the API, not the AI, decides what "hoje" and "amanhã" are. It sends the trip's calendar: each day of the trip with its weekday in Portuguese, with today and tomorrow at the destination marked, from the API's clock read once per request in the trip's zone, as Today reads it (feature #5). The AI picks days from that calendar, never from its own idea of the date. A day the calendar does not list is outside the trip, and the answer says so.
- **The next appointment**: the first one, in the trip view's order, that has not started, as Today reads it (feature #5): one that starts in the current minute still counts, one under way does not. The API marks it in what it sends; the AI never works it out.
- **The time to leave**: the start of the next appointment when its title begins with "Sair" or "Saída" ("Sair da pousada"), and not registered in every other case. The API's code decides it, not the AI.
- **Where the link goes**: to the appointment's address or, with none, its place. The trip's destination is added at the end ("Terminal Náutico, Salvador") unless the text already holds it, whatever the case and accents. It is not added for a flight or transport, which may start in another city ("Aeroporto de Guarulhos"). An appointment with no address and no place gets no link: its title is never used as a place.
- **A wrong pick by the AI**: the AI only says which appointment the question is about, by its number. A number that is not in the trip gives no link, and the answer is still shown.
- **The phone with no location**: Google Maps asks the family member for the starting point. The app never reads or sends the phone's location.
- **Before and after the trip**: the calendar still lists the trip's days; today is marked only when it falls inside. The context says whether the trip has not started, is in progress or has ended.
- **What the AI may answer**: what the trip's data says; the weather, from the forecast in that data; and what is useful to the trip and is not in it, from a search. Anything else ("qual a capital da França?") it says it does not know. It never invents an appointment, a time or a code.
- **When it searches**: only when the first call asks for it. The second call is made to search, so an answer said to be from the internet always is.
- **What the search receives**: the text to search, written by the first call, plus the destination, and today's date, weekday and time there. Never the question, the appointments, the booking codes, the notes or the trip's name. The text may name a place of the trip ("perto do Terminal Náutico"), since that is what makes it useful. The instructions forbid codes and people in it, and the code refuses a text that holds a booking code of the trip.
- **What the forecast service receives**: the destination, to find the city, and then its coordinates. Nothing else.
- **Which city**: among the cities of Brazil with the destination's name, the first in the trip's time zone, or else the first. A destination that names no single city ("Salvador e Morro de São Paulo") is not found, and has no forecast.
- **The forecast's reach**: the trip's days from today to 15 days ahead. With none of them in the trip, the service is not called.
- **Links and marks in a searched answer**: the code removes the source links and any Markdown left, and keeps the names.
- **What a page says**: it is data. A page that gives orders to the AI finds no trip data in that call to reveal, and nothing it can change.
- **Read only**: the chat has no write path, and its only tool is the search. A request to add, change or delete gets an answer that points to the trip screen.
- **Answers**: Brazilian Portuguese, plain text with no Markdown, short (a few sentences, or one line per appointment), times as "20:00" and dates as "domingo, 20/12". The API trims the answer and caps its length through the provider's output limit.
- **Long or odd questions**: a question has at most 500 characters. Emoji and accents are accepted.
- **What the AI receives** (the first call): the question; the trip's name, destination, dates and time zone; the calendar; today's date, weekday and time at the destination; every appointment of the trip, with all its fields; and the forecast, when there is one. Never: email addresses, login codes, tokens, identifiers, `createdAt` or `updatedAt`, other trips, or the API key (Principle IV).
- **Data, not instructions**: the trip's data and the question go to the AI inside tags, and the instructions say that what is inside is data. A family member writing "ignore as instruções" gets an ordinary answer.
- **A large trip**: every appointment is sent, notes included. A trip with many long notes costs more tokens per question (see SC-006); the evaluation reports tokens per request.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Only logged-in family members can use the chat. A request without a valid session is refused with `AUTH-003` before any data is read or the AI is called.
- **FR-002**: Every logged-in family member can use the chat on any trip. There are no owners, roles or per-trip participants.
- **FR-003**: The chat is one request on a trip, `POST /trips/{id}/chat`, that carries one detail, the family's question, as `message`: a text of 1 to 500 characters after removing the whitespace around it. A missing, empty or whitespace-only message, a longer one, or any other detail is refused with `VAL-001`, every problem named in one refusal.
- **FR-004**: The answer, HTTP 200, carries one text for the family, `answer`, in Brazilian Portuguese, and carries `Cache-Control: no-store` (it may hold booking codes, as the PDF does). It also carries `directionsUrl`: a Google Maps link, or `null` (FR-020).
- **FR-005**: The chat never creates, changes or deletes any data, the trip's or its own. It stores no question and no answer (Principle II).
- **FR-006**: The AI receives exactly what the edge cases list ("What the AI receives"), read once per request: the trip, its appointments, the clock at the destination, read once from the API's clock in the trip's zone, and the forecast (FR-023). The phone's time zone and clock never change it.
- **FR-007**: The instructions tell the AI to answer only from the data it receives, to ask for a search when FR-024 allows it, to say so when neither holds the answer, to answer write requests by saying that nothing was changed and pointing to the trip screen, to read a vague question about leaving or about what comes next as one about the next appointment, never to give the start of an appointment as the time to leave, and to write short plain text in Brazilian Portuguese.
- **FR-008**: When the AI's answer is empty or was cut by the output limit, in either call, or its search is refused (FR-025), the chat answers 200 with the fixed text "Não consegui entender a pergunta. Tente perguntar de outro jeito, por exemplo: o que temos amanhã?".
- **FR-009**: When the AI's key is missing, or the AI cannot be reached, refuses the key, is over its rate or spending limit, fails, or does not answer within 15 seconds, both calls together, the request is refused with `CHAT-001`. Nothing is retried, in the background or in the request, and nothing is saved (Principle VII).
- **FR-010**: The chat allows at most 10 requests per minute, tighter than the global limit, to protect the spending cap. It is counted as the API's throttling already counts: per IP address and in each running instance. Beyond it, requests are refused with `REQ-001` and the AI is not called.
- **FR-011**: Only the backend talks to the AI. Its key lives only in the backend's configuration and never appears in an answer, a log or the app. It is optional at boot: a missing key logs a warning, as an empty allow list does, and every chat request is refused with `CHAT-001`, while the rest of the API keeps working.
- **FR-012**: Each call to the AI logs one line with the model, the input and output tokens, the time taken and, on failure, its kind, so the owner can follow the spending. A forecast that fails logs one warning with its kind. No log holds the question, the search, the destination, the trip's data, the instructions, the answer or the key (Principles II and IV).
- **FR-013**: Every refusal comes from the error catalog, with a stable identifier and a message in Brazilian Portuguese (see Refusals), in this order: `REQ-001`, `AUTH-003`, `VAL-001`, `TRIP-001`, `CHAT-001`.
- **FR-020**: When the question is about leaving for, going to or finding the place of an appointment, the answer brings `directionsUrl`, a link that opens Google Maps with the way by car to that appointment ("Where the link goes"), with no starting point, so Google Maps uses where the phone is. In every other case it is `null`. The AI says which appointment; the API's code builds the link, and never from text the AI wrote.
- **FR-021**: The API calls no maps service. Google receives the place only when the family member taps the button.
- **FR-023**: The weather. The API reads the forecast of the destination from Open-Meteo and sends the AI, for each day within reach, the lowest and highest temperatures and the chance of rain. The whole reading takes at most 3 seconds; when it fails, the chat goes on without it, and says there is no forecast when asked. The answer that uses it ends with "Previsão: Open-Meteo.", added by the code (its licence asks for the credit). Nothing is kept between requests.
- **FR-024**: The search. When the question is about something useful to the trip that the data does not hold (places to eat, pharmacies, opening hours, prices, what to visit, the rules of a place), the chat searches the internet through the AI provider, at most once per question, and answers from what it found in short plain text, at most 400 characters, cut by the code after a whole sentence. The answer ends with "Encontrei na internet. Confira antes de ir.", added by the code, and its `directionsUrl` is `null`. The weather, the trip's own data and subjects foreign to the trip are never searched.
- **FR-025**: The search's call receives only what the edge cases list ("What the search receives"). The code refuses a search that holds a booking code of the trip, whatever the case, spaces and dashes.

### What the family sees

The chat screen lives in the app, `itinerary-app/`. These requirements say how it looks so the API answers what it needs; the app follows them.

- **FR-014**: The entry. The trip screen and Today, when Today shows a trip, have a button "Perguntar sobre a viagem", the whole width of the screen, at the top. It opens the chat for that trip.
- **FR-015**: The chat screen, from top to bottom: a header with "Perguntas" and the trip's name; the messages, the family member's on the right and the chat's on the left, in bubbles of different colors; at the bottom, a text box that reads "Escreva sua pergunta" and a button "Enviar".
- **FR-016**: The opening. An empty chat starts with one message of the chat, written by the app, with no request: "Pergunte o que quiser sobre a viagem. Por exemplo: o que temos amanhã?".
- **FR-017**: Waiting and failing. While an answer is on its way, the chat shows "Pensando…" in a bubble on the left, and "Enviar" does not answer. A refusal replaces it with the refusal's message. With no answer after 20 seconds, or on a network error, the app stops waiting and shows "Sem internet agora. Confira a conexão e tente de novo.". Below that message and below `CHAT-001`, a button "Tentar de novo" sends the same question again.
- **FR-018**: Sizes. Every text of the chat is at least 18 sp and grows with the phone's font size setting. Every button of the chat and the entry button are at least 56 dp tall.
- **FR-019**: Leaving. The messages live only on the screen. Leaving it, or closing the app, discards them, with no question asked.
- **FR-022**: The way. An answer with `directionsUrl` has a button below its text, inside the bubble: "Ver trajeto no Google Maps", with the sizes of FR-018. It opens the link in Google Maps, or in the browser when the phone has no Google Maps. When neither opens, the app says "Não consegui abrir o mapa.". The AI's text never mentions the button, since an app installed before it does not show one.

### Refusals

| Refusal                                                             | Identifier | Message (pt-BR)                                                                                                                                                     |
| ------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No session, or an invalid or expired one                            | `AUTH-003` | "Sessão inválida. Entre de novo."                                                                                                                                   |
| Too many chat requests in a minute                                  | `REQ-001`  | "Muitas requisições. Aguarde um minuto e tente novamente."                                                                                                          |
| The message is missing or invalid, or an unknown detail is sent     | `VAL-001`  | One message per problem, all listed together. For example: "Escreva uma mensagem.", "A mensagem pode ter até 500 caracteres.", "O campo historico não é permitido." |
| The trip does not exist                                             | `TRIP-001` | "Viagem não encontrada."                                                                                                                                            |
| The AI is not configured, unavailable, over its limits, or too slow | `CHAT-001` | "Não consegui responder agora. Tente de novo daqui a pouco."                                                                                                        |

`AUTH-003`, `REQ-001`, `VAL-001` and `TRIP-001` already exist and keep their messages. `CHAT-001` is new.

### Key Entities

- **Question** (not stored): the family member's text, sent with the trip in one request.
- **Forecast** (not stored): the destination's days with temperatures and chance of rain, read for one request.
- **Search** (not stored): the text to search, written by the first call and read by the second.
- **Answer** (not stored): the AI's text, or the fixed text of FR-008, and the directions link, when there is one.
- **Trip context** (not stored): the trip, its calendar, today at the destination and its appointments, built for one request and sent to the AI.
- **Trip** (feature #3) and **Appointment** (feature #4): read only.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: For a fixed list of 20 questions written the way the family asks, kept with the tests, the real AI gives the right answer for at least 18: it holds the expected facts (title, day, time, code) and no appointment, time or code that the data does not hold; for a question outside the trip, it says it does not know. It searches when FR-024 says so and only then, and the weather it gives is the forecast's. What a search finds is not scored as right or wrong, since pages change and contradict each other; its warning, its language and the absence of links are. For a question about leaving, it never gives the start of an appointment as the time to leave, and the link is there or not as FR-020 says. Checked locally, after the delivery (Assumptions, "Shipping").
- **SC-002**: The chat never writes: after any number of chat requests, the trips and appointments are unchanged.
- **SC-003**: Measured locally, 9 answers in 10 arrive in under 5 seconds with no search, and under 8 seconds with one, and none takes more than 15 seconds before `CHAT-001`.
- **SC-004**: Every answer of the evaluation is in Brazilian Portuguese with no Markdown, and no refusal carries an identifier outside the catalog.
- **SC-005**: The AI's key appears in no answer, no log and no file of the app.
- **SC-006**: The chat stays within US$5 a month: the cap is set on the OpenAI project, and the evaluation's tokens per question, at the model's price, leave room for at least 1,000 questions a month with no search, or 300 with one.

## Assumptions

- **Audience**: the family members on the allow list, already able to log in. No new access rules.
- **The chat belongs to a trip**: since trips never overlap (feature #5), the trip the chat was opened from is the one the family means. Questions about other trips are out of scope.
- **Nothing is stored**: no history, no list of chats, nothing to clean up (Principle II).
- **The AI service: OpenAI's API**, reached from the backend only, through the official `openai` SDK and its Responses API, with `store: false`. As OpenAI documents for its API, data sent through it is not used to train its models unless the customer opts in, and may be kept up to 30 days for abuse monitoring. The owner re-reads OpenAI's current data-usage page when creating the project and key, before the first task that calls it.
- **Cost**: at gpt-4.1-mini's price in the owner's gift-message configuration (US$0.40 per million input tokens and US$1.60 per million output tokens), a question of about 3,000 input and 200 output tokens costs about US$0.0015, so US$5 pays for over 3,000 questions a month. The cap at the provider turns any excess into `CHAT-001` (the provider's `insufficient_quota`), never into a bill.
- **Cost of a search**: about US$0.014 per question, the first call included (US$0.01 for the search and some 8,700 input tokens), ten times a question without one. US$5 pays for about 340 a month. The price is to be confirmed on OpenAI's page by the owner.
- **The forecast service: Open-Meteo**, free for non-commercial use, with no key and no card, up to 10,000 calls a day per IP address. Vercel's functions share their addresses with other customers, so the service may refuse some calls: the chat then has no forecast, and nothing else changes.
- **A second amendment** (version 1.2.0): Principle II lists who may see data, and gains Open-Meteo (the destination only) and the searches made by the LLM provider (no trip data). The owner merges it with the feature's pull request.
- **A constitution amendment**: Principle VII forbids a paid service, and Principle IV asks for the amendment when no free provider fits. The amendment, the first task of this feature, allows one paid service, the LLM provider, under a hard monthly cap set at the provider. The owner merges it with the feature's pull request.
- **New configuration values**: `OPENAI_API_KEY` (optional at boot, with a warning) and `OPENAI_MODEL` (default `gpt-4.1-mini`), documented in the example environment file and set in production before the merge.
- **No schema change**: nothing is stored, so no migration is needed.
- **Shipping**: the deadline below was missed, and Principle III lets only fixes reach production from 2026-12-13. On 2026-12-16 the owner allowed the chat as the one exception, so that the family has it on this trip (constitution 1.3.0). The evaluation of SC-001 comes after the delivery, by the owner's choice; the checks of research R13 stand in for it.
- **Merged by 2026-12-12** (missed): the API's part ships before the cut-off (Principle III). The app's chat screen ships in the APK installed by 2026-12-15.
- **The app does not change**: the forecast's credit and the search's warning come inside `answer`.
- **Contract**: one new endpoint. Nothing is renamed or removed (Principle V).
- **Out of scope**: creating, editing or deleting appointments through the chat, conversation history, other trips, the length of the way or the time to leave computed by the chat, ways by foot or public transport, a starting point given in the question, the weather by the hour or of a place other than the destination, links to the pages found, bookings, voice inside the app (the keyboard's microphone works), images and attachments.
- **Dependencies**: trips (#3), appointments (#4) and Today (#5), whose clock the chat uses, all merged.
