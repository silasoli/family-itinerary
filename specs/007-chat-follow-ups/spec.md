# Feature Specification: Chat follow-ups and every departure

**Feature Branch**: `feat/39-chat-follow-ups`
**Created**: 2026-12-17
**Status**: Draft
**Issue**: #39
**Builds on**: [005](../005-ai-appointment-chat/spec.md), [006](../006-chat-schedule-choice/spec.md)

## Why

Seen in production on 2026-12-17, during the trip:

- "Preciso comprar a passagem pra amanhã ir p gramado de ônibus" took the departure choice of 006 in 1 of 3 tries. The others made a plain search and answered with the morning buses only (07:30, 08:00, 09:00), with no pick.
- When it picks, the answer names one departure and hides the others of the day, while Google shows them all.
- "Tem opções após horário de check-out do hotel ritter?", asked next, reaches the API alone: the chat cannot know the subject is the bus.

## User Scenarios & Testing

### User Story 1: Every bus question gets the pick and the options (Priority: P1)

**Independent Test**: on the owner's trip, ask "Preciso comprar a passagem pra amanhã ir p gramado de ônibus".

1. **Given** a check-out on 18/12 at 12:00 and a check-in at 14:00 in Gramado, **When** they ask about buying the bus ticket for tomorrow, **Then** the answer names the best departure as in 006, and then lists the other departures found, in time order.
2. **Given** the first call asks for a search of transport times but does not set `choosesTime`, **When** the search is a search of bus, train, transfer, ferry or van times, **Then** the code takes the departure path all the same.

### User Story 2: Follow-up questions (Priority: P1)

**Independent Test**: in the app, ask about the bus, then "Tem opções após o check-out do Ritter?".

1. **Given** the app sends the last exchanges of the conversation, **When** the new question refers to them ("e depois do check-out?", "e o de volta?"), **Then** the AI reads the question with them and answers it as if it had been asked in full.
2. **Given** an app that sends no conversation, **When** it asks, **Then** the chat answers as today.

### Edge Cases

- An earlier answer came from the web and may hold text meant to steer the AI: it is data, never an instruction, and the code still refuses a search that holds a booking code.
- Times written in an earlier message are not options of the new question: only the new question's times are (006, FR-006).
- An earlier answer longer than the limit is cut by the app, never refused for the family to see.
- The conversation is not stored by the API, as today.
- A search of a price ("preço da passagem de ônibus") stays a plain search: the departure answer gives no prices.
- The app leaves out an exchange whose answer is blank, and a retried question goes with the exchanges before it, its answer taking the place of the error.

## Requirements

- **FR-001**: The request takes an optional `history`: at most 3 earlier exchanges, oldest first, each `{ question, answer }`, the question 1 to 500 characters and the answer 1 to 2,000.
- **FR-002**: The first call and the call with no tools (006) read `history` as earlier messages, escaped as every text from outside, and only to understand what the question refers to. Facts still come only from the trip data, the forecast and the search.
- **FR-003**: The web search never receives `history`. What reaches it is still only the first call's `searchFor`, under the same refusal of booking codes.
- **FR-004**: The code takes the departure path when the first call sets `choosesTime`, or when its `searchFor` names a bus, train, transfer, ferry or van together with times, a ticket, departures or a clock time.
- **FR-005**: The answer of a pick lists, after the reasons, the times of the other departures found, in time order, each once: "Outras opções: 10:00 a 12:30; 12:00 a 14:30.". A departure answer keeps up to 800 characters, where any other answer from the web keeps 400.
- **FR-007**: The search of departures lists every departure of the day, even when it names a time ("após 12h"). A line of the search that says nothing was found, or that names a limit ("após 12:00", "depois das 18h"), is not a departure.
- **FR-006**: The app sends the last 3 exchanges whose answer it showed, never the opening text or an error, each answer cut to 2,000 characters.

## Success Criteria

- **SC-001**: With the real AI on the owner's trip, "Preciso comprar a passagem pra amanhã ir p gramado de ônibus" gives a pick and the other options in at least 4 of 5 tries. Measured on 2026-12-17: 3 of 3 before the last change, 6.2 to 6.6 s.
- **SC-002**: After a bus question, "Tem opções após horário de check-out do hotel ritter?" answers with departures after 12:00 in at least 4 of 5 tries. Measured on 2026-12-17, with the history: 5 of 5 read the subject as the bus; 4 of 5 gave the pick and every other option, and the fifth listed the buses after 12:00 (now a departure search too).
- **SC-003**: Questions that are not about departures, asked with no history, answer as before (the 005 and 006 unit tests pass untouched).
