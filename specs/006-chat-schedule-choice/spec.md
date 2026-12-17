# Feature Specification: The chat picks the best departure

**Feature Branch**: `feat/37-chat-schedule-choice`

**Issue**: #37 (Chat escolhe o melhor horário de transporte)

**Created**: 2026-12-17

**Status**: Approved by the owner on 2026-12-17 ("implemente!")

**Input**: On the trip, the owner asked the chat which bus to take from Porto Alegre to Gramado. It searched the web and answered with timetables, but could not say which one fits the trip: the search never sees the trip, on purpose. The owner wants the chat to pick the best time from the appointments, such as the check-out of one hotel and the check-in of the next.

## Clarifications

### Session 2026-12-17

- Q: Why can't the search see the trip? → A: It must not. A search carries its text to the search provider and to the pages, and a page may hold instructions written for the AI. The call that reads the trip never reaches the internet, and the call that reaches it never reads the trip (constitution, Principle II).
- Q: How is the choice made, then? → A: The search lists the departures it found, with no trip data. A third call, with no tools, reads the trip and that list and says only which appointments the departure sits between: the one the family leaves and the one they go to. The code then reads the times, picks the departure and writes the answer. Pages reach the trip call only as text, and that call has no way out but two numbers.
- Q: Why does the code pick, and not the AI? → A: The AI got the times wrong. Told to pick, it chose the 07:30 bus "after the 12:00 check-out", and the 15:00 bus as arriving "before" the 14:00 check-in. Naming the two appointments it got right every time, so the code does the comparing, as it already decides the calendar and the time to leave.
- Q: What if the family already has the times? → A: They write them in the question ("tenho ônibus às 9h, 11h e 13h, qual pego?"). The same third call names the appointments, and the code picks among the times written, with no search. Two times or more in the question are always options: the code searches nothing then, even when the AI asks for a search, since it once did and the code picked a time the family never named.
- Q: Which departure is best between two hotels? → A: The one that arrives closest to the next check-in, a little before or after: a check-in opens, it does not start. Before a flight, a tour or a meal, the latest that arrives an hour early. After something that is not a lodging, one that leaves at least 30 minutes after it ends. With no arrival known, the one that leaves closest to the end of the lodging.
- Q: Which kinds of transport? → A: Anything with departure times: bus, train, ferry, transfer, a tour that leaves at set times.

## User Scenarios & Testing

### User Story 1 - Ask which departure to take (Priority: P1)

A family member asks which bus to take between two places of the trip. The chat finds the departures and answers with the one that fits the appointments, and why.

**Independent Test**: with a trip that has a check-out at 12:00 and a check-in at 14:00 in another city, ask "qual ônibus pego para Gramado no dia 18?" and get one departure after the check-out, with the reason.

**Acceptance Scenarios**:

1. **Given** a check-out on 18/12 at 12:00 and a check-in at 14:00 in Gramado, **When** they ask "qual o melhor horário de ônibus de Porto Alegre para Gramado no dia 18?", **Then** the API searches for the departures with no trip data, a call with no tools names the two lodgings, the code picks the departure that arrives closest to 14:00, and the answer names it, says why with both times, and ends with "Encontrei na internet. Confira antes de ir.".
2. **Given** the call with no tools names no appointment, or one that is not in the trip, **When** the answer is built, **Then** the family gets what the search found, with the same warning.
3. **Given** a flight at 18:00 and no departure arriving by 17:00, **When** the chat answers, **Then** it says that none arrives in time and lists them, with the warning.
4. **Given** the question lists the times ("tenho ônibus às 9h, 11h e 13h, qual pego para Gramado?"), **When** the chat answers, **Then** it picks among them from the appointments and searches nothing.
5. **Given** the search would hold a booking code, **When** the chat answers, **Then** nothing is searched and the family gets the fixed text, as today.
6. **Given** a question that is not about choosing a departure ("onde jantar?", "o que temos amanhã?"), **When** the chat answers, **Then** it answers as before this feature.

### Edge Cases

- The search finds nothing usable: the fixed text "Não consegui entender a pergunta…", as today.
- The picking call fails or answers nothing usable: the family gets what the search found, with the warning.
- The 15-second limit runs out in the first call or the search: `CHAT-001`, as today. In the third call, it counts as a failure of that call (FR-004): the family gets what was found.
- A departure arriving before it leaves arrives the next day ("22:30 a 00:45"). A second time more than 12 hours after the first is no arrival: it is a length ("08:00, 2h").
- An appointment on another day than the departures counts as that day, and the answer names its day.
- In a question, a time after words such as "check-out", "chegar antes das" or "saída" is a limit, not a departure to pick.
- Written times that give nothing to pick, when the first call asked for a search, lead to that search, never to the first answer "Pesquisando.".

## Requirements

### Functional Requirements

- **FR-001**: The first call says, besides what it says today, whether the question asks which of several departures to take (`choosesTime`).
- **FR-002**: When it does and asks for a search, the search call lists the departures of the day asked, one per line, with the time it leaves, the time it arrives or how long it takes, who runs it and where it leaves from. It carries no trip data but the destination, the date and time there and the search, as today.
- **FR-003**: A third call, with no tools, reads the trip's context, the question and the list found, and returns the numbers of the appointment the family leaves (`leavingFrom`) and of the one they go to (`goingTo`), each or both null.
- **FR-004**: The code reads each line of the list (the first time leaves, the second arrives), picks the departure by FR-009 and writes the answer: the departure, its arrival, the rest of its line, and the reasons with the appointments' times. When the third call names nothing usable, or fails, the answer is the list found, cleaned and cut as a search answer is.
- **FR-005**: An answer built from a search ends with `SEARCH_WARNING`, and is cleaned of links and marks and cut at 400 characters, as today.
- **FR-006**: When the question writes the times to pick from, the first call sets `choosesTime` and asks for no search, and the code picks among those times as in FR-004, with no arrival known. Two times or more always count as options, whatever the first call asks. When nothing can be picked, the answer is the first call's.
- **FR-009**: Departures are compared in time order, whatever the order of the list. Arriving at a lodging, the departure that arrives closest to its start, the one that leaves earlier on a tie. Arriving at anything else, the latest that arrives at least 60 minutes before it starts, or none. Leaving something that is not a lodging, only departures at least 30 minutes after it ends. With no arrival known, the departure that leaves closest to the end of the lodging left, or the first one after something else ends.
- **FR-007**: The three calls share the question's one 15-second signal, with no retry, and log as the two do today, with no question, answer, search or destination.
- **FR-008**: Nothing changes in the HTTP contract or the app.

### Key Entities

- **Departure list**: plain text from the search call, one departure per line. Never stored.

## Success Criteria

- **SC-001**: Asked about the bus of 18/12 on the owner's trip, the real AI names the two lodgings and the answer gives the departure that arrives closest to the 14:00 check-in, in at least 4 of 5 tries, within 15 seconds. Measured on 2026-12-17: 7 of 7, from 4.9 to 8.3 s.
- **SC-002**: With the times in the question, it picks one of them in at least 4 of 5 tries, with no search. Measured on 2026-12-17: 6 of 6, from 1.9 to 4.2 s.
- **SC-003**: No unit test reaches OpenAI, and every test of the chat passes.

## Assumptions

- Shipping: Principle III lets only fixes reach production during the trip. On 2026-12-17 the owner allowed this feature as an exception (constitution 1.4.0). It changes only the API: Vercel deploys it at the merge, and the installed app needs no update.
- The length of the trip between two cities comes from the search, or from the question. The chat may say that it is an estimate.
