import type { Appointment } from '../appointments/entities/appointment.entity';
import type { Trip } from '../trips/entities/trip.entity';
import { dayOf, type ContextAppointment, type TripContext } from './context';
import { CHAT_ERRORS } from './constants/chat.errors';
import { departureText, parseDepartures, type Departure } from './departures';
import { directionsUrl } from './directions';
import type { ChatMessage } from './prompt';
import {
  allowedSearch,
  departuresInput,
  plainAnswer,
  searchInput,
} from './search';

// The AI asks, the code answers with facts it worked out: it never computes a
// date or a clock time itself (specs 005 to 008).
type Parameters = {
  type: 'object';
  properties: Record<string, unknown>;
  required: string[];
  additionalProperties: false;
};

export interface ToolDefinition {
  type: 'function';
  name: string;
  description: string;
  parameters: Parameters;
  strict: true;
}

const DATE = {
  type: 'string',
  description: 'A day of the calendar, as YYYY-MM-DD.',
};
const NUMBER = {
  type: 'integer',
  description: 'The number of an appointment.',
};
const AROUND = {
  leavingFrom: {
    type: ['integer', 'null'],
    description:
      'The number of the appointment the family leaves to take it, such as the lodging they check out of, or null.',
  },
  goingTo: {
    type: ['integer', 'null'],
    description:
      'The number of the appointment they go to, such as the next lodging, a flight or a tour, or null.',
  },
};

const tool = (
  name: string,
  description: string,
  properties: Record<string, unknown> = {},
): ToolDefinition => ({
  type: 'function',
  name,
  description,
  parameters: {
    type: 'object',
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  },
  strict: true,
});

export const TOOLS: ToolDefinition[] = [
  tool(
    'dia',
    'Every appointment that starts, is under way or ends on a day, with its times and details, each marked "onThisDay": starts, ends, starts and ends, or under way. Use it for any question about what is planned on a day.',
    { date: DATE },
  ),
  tool(
    'compromissos',
    'Every appointment of the trip, in order, with its number, type, title, start, end, place and address. Use it to find one by its name or kind, such as the flight back.',
  ),
  tool(
    'compromisso',
    'One appointment with every detail: place, address, booking code, notes and link.',
    { number: NUMBER },
  ),
  tool(
    'proximo_compromisso',
    'The next appointment from now, and "timeToLeave", the time the family registered to leave, or that none was registered.',
  ),
  tool(
    'previsao',
    'The weather forecast of a day at the destination: chance of rain and lowest and highest temperatures.',
    { date: DATE },
  ),
  tool(
    'horarios_transporte',
    'Searches the web for the departures of a bus, train, transfer, ferry or van, and returns the best one for the trip and every other one, already worked out. "search" names where from, where to and the day, never a time, a booking code, a person or where the family sleeps.',
    { search: { type: 'string' }, ...AROUND },
  ),
  tool(
    'escolher_horario',
    'Picks the best of the departures the question itself writes, with no search. "times" holds one departure per line, as "HH:MM" or "HH:MM a HH:MM".',
    { times: { type: 'string' }, ...AROUND },
  ),
  tool(
    'pesquisar',
    'Searches the web for something at the destination that the trip does not hold: restaurants, pharmacies, what to visit, opening hours, prices, rules. "search" is short, in Portuguese, and never holds a booking code, a person, the name of the trip or where the family sleeps.',
    { search: { type: 'string' } },
  ),
  tool(
    'rota',
    'Gives the family a Google Maps button with the way to an appointment, when it has a place or an address.',
    { number: NUMBER },
  ),
];

export interface ToolFacts {
  trip: Trip;
  now: string;
  context: TripContext;
  // In context order, as the numbers are: the link needs the raw type.
  appointments: Appointment[];
  question: string;
}

export interface WebSearch {
  search(
    input: ChatMessage[],
    timeZone: string,
    signal: AbortSignal,
  ): Promise<string | null>;
}

const NOT_FOUND = 'Não encontrei.';
const NO_ENDS =
  'diga de qual compromisso a família sai ou para qual vai: ache os números com "dia" ou "compromissos" e chame de novo.';
// Said so the AI searches again: refused, it gave up on the bus.
const REFUSED =
  'busca recusada: ela tinha o nome de uma hospedagem ou um código de reserva. Busque de novo só com as cidades e o dia.';

// One per question: it keeps what the answer must carry (a credit, the
// warning, the link) whatever the AI writes.
export class ChatTools {
  usedForecast = false;
  usedWeb = false;
  directionsUrl: string | null = null;
  // The code's pick of a departure goes to the family as written: the AI
  // changed a time and dropped the arrivals when it retold it.
  departureAnswer: string | null = null;

  constructor(
    private readonly facts: ToolFacts,
    private readonly web: WebSearch,
    private readonly signal: AbortSignal,
  ) {}

  // Never throws for what the AI sent: an error is an answer it can read.
  // Only the search failing past the deadline throws, as CHAT-001.
  async run(name: string, rawArguments: string): Promise<string> {
    let args: Record<string, unknown>;
    try {
      args = JSON.parse(rawArguments) as Record<string, unknown>;
    } catch {
      return failure('argumentos inválidos');
    }
    if (typeof args !== 'object' || args === null)
      return failure('argumentos inválidos');
    switch (name) {
      case 'dia':
        return this.day(args.date);
      case 'compromissos':
        return result(this.facts.context.appointments.map(summaryOf));
      case 'compromisso':
        return this.appointment(args.number);
      case 'proximo_compromisso':
        return this.next();
      case 'previsao':
        return this.forecast(args.date);
      case 'horarios_transporte':
        return this.departures(args.search, args.leavingFrom, args.goingTo);
      case 'escolher_horario':
        return this.pick(args.times, args.leavingFrom, args.goingTo);
      case 'pesquisar':
        return this.searchWeb(args.search);
      case 'rota':
        return this.route(args.number);
      default:
        return failure('ferramenta desconhecida');
    }
  }

  private day(date: unknown): string {
    const day =
      typeof date === 'string' ? dayOf(this.facts.context, date) : null;
    return day ? result(day) : failure('dia fora da viagem');
  }

  private numbered(number: unknown): ContextAppointment | undefined {
    return Number.isInteger(number)
      ? this.facts.context.appointments[(number as number) - 1]
      : undefined;
  }

  private appointment(number: unknown): string {
    const appointment = this.numbered(number);
    return appointment
      ? result(appointment)
      : failure('compromisso não encontrado');
  }

  private next(): string {
    const { nextAppointment, timeToLeave } = this.facts.context;
    return result({
      next: nextAppointment === null ? null : this.numbered(nextAppointment),
      timeToLeave,
    });
  }

  private forecast(date: unknown): string {
    const { forecast } = this.facts.context;
    if (typeof forecast === 'string') return failure('previsão indisponível');
    const day = forecast.find((entry) => entry.date === date);
    if (!day) return failure('sem previsão para esse dia');
    this.usedForecast = true;
    return result(day);
  }

  private allowed(search: unknown): search is string {
    return (
      typeof search === 'string' &&
      allowedSearch(
        search,
        this.facts.appointments,
        this.facts.trip.destination,
      )
    );
  }

  private async departures(
    search: unknown,
    leavingFrom: unknown,
    goingTo: unknown,
  ): Promise<string> {
    // With neither, nothing can be picked: the AI searched, then listed the
    // times and asked the family which one. A number of no appointment counts
    // as none.
    if (!this.numbered(leavingFrom) && !this.numbered(goingTo))
      return failure(NO_ENDS);
    // Two times or more in the question are the options (spec 006): the AI
    // did not always pass them to "escolher_horario".
    const written = parseDepartures(this.facts.question, 'each');
    if (written.length >= 2)
      return (
        this.picked(written, leavingFrom, goingTo) ??
        failure('nada para escolher')
      );
    if (!this.allowed(search)) return failure(REFUSED);
    const { trip, now } = this.facts;
    const found = await this.searched(departuresInput(search, trip, now));
    if (!found) return failure(NOT_FOUND);
    this.usedWeb = true;
    return (
      this.picked(parseDepartures(found), leavingFrom, goingTo) ??
      result({ answer: plainAnswer(found) })
    );
  }

  private picked(
    departures: Departure[],
    leavingFrom: unknown,
    goingTo: unknown,
  ): string | null {
    const going = this.numbered(goingTo);
    const text = departureText(
      departures,
      this.numbered(leavingFrom) ?? (going && this.leftBefore(going)),
      going,
    );
    if (!text) return null;
    this.departureAnswer = text;
    return result({ answer: text });
  }

  private pick(times: unknown, leavingFrom: unknown, goingTo: unknown): string {
    if (typeof times !== 'string') return failure('horários inválidos');
    return (
      this.picked(parseDepartures(times), leavingFrom, goingTo) ??
      failure('nada para escolher')
    );
  }

  // The AI named only where the family goes: they leave what ends that day
  // before it, such as the check-out before the next check-in.
  private leftBefore(
    going: ContextAppointment,
  ): ContextAppointment | undefined {
    return this.facts.context.appointments
      .filter(
        ({ number, end }) =>
          number !== going.number &&
          end.date === going.start.date &&
          end.time <= going.start.time,
      )
      .at(-1);
  }

  private async searchWeb(search: unknown): Promise<string> {
    if (!this.allowed(search)) return failure(REFUSED);
    const { trip, now } = this.facts;
    const found = await this.searched(searchInput(search, trip, now));
    const answer = plainAnswer(found ?? '');
    if (!answer) return failure(NOT_FOUND);
    this.usedWeb = true;
    return result({ answer });
  }

  // A search that fails leaves the AI the other tools. Past the deadline,
  // the next round fails too, and the question gets CHAT-001.
  private async searched(input: ChatMessage[]): Promise<string | null> {
    try {
      return await this.web.search(
        input,
        this.facts.trip.timeZone,
        this.signal,
      );
    } catch (error) {
      if (error === CHAT_ERRORS.UNAVAILABLE) return null;
      throw error;
    }
  }

  private route(number: unknown): string {
    const appointment = Number.isInteger(number)
      ? this.facts.appointments[(number as number) - 1]
      : undefined;
    const url = appointment
      ? directionsUrl(this.facts.trip, appointment)
      : null;
    if (!url) return failure('compromisso sem endereço');
    this.directionsUrl = url;
    return result({ shown: true });
  }
}

// Where each one is, so a bus between two hotels is searched between their
// cities: told only the titles, the AI searched "Gramado para Gramado".
const summaryOf = ({
  number,
  type,
  title,
  start,
  end,
  place,
  address,
}: ContextAppointment) => ({ number, type, title, start, end, place, address });

const result = (value: unknown) => JSON.stringify(value);
const failure = (error: string) => JSON.stringify({ error });
