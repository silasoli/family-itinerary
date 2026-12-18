import type { ContextAppointment, ContextMoment } from './context';
import { clockTimes } from './search';
import { TYPE_LABELS } from '../pdf/constants/labels';

// The AI only says which appointments the departure sits between: comparing
// clock times was where it went wrong (spec 006, clarifications).
export interface Departure {
  leave: string;
  arrive: string | null;
  details: string;
}

// Before anything that is not a lodging, such as a flight or a tour.
const ARRIVAL_MARGIN = 60;
// After something that is not a lodging ends, to reach where it leaves from.
const LEAVING_MARGIN = 30;
// A second time further than this from the first is no arrival: "08:00, 2h"
// is a length, not a bus that arrives at 02:00 the next day.
const LONGEST_TRIP = 12 * 60;
const DAY = 24 * 60;

const minutes = (time: string) => {
  const [hours, mins] = time.split(':').map(Number);
  return hours * 60 + mins;
};
const daysBetween = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / (DAY * 60_000);
const isLodging = ({ type }: ContextAppointment) =>
  type === TYPE_LABELS.lodging;
const CONNECTORS =
  /^[\s,;:–—-]*(?:(?:às|as|a|até|e)\s+)?|(?:\s+(?:às|as|a|de|e))?[\s,;:–—-]*$/gi;
const clean = (text: string) => text.replace(CONNECTORS, '').trim();
// In a question, a time after these words is a limit, not a departure: "o
// check-out é às 12h", "para chegar antes das 14h".
const NOT_A_DEPARTURE =
  /(?:antes|depois|até|check-?in|check-?out|chegar|chegada|entrada|saída|sair|almoço|jantar|voo)\D{0,12}$/i;

// A line of the search that is no departure: "Não encontrei horários após
// 12:00", "Saídas depois das 12:00:".
const NOTHING_FOUND = /(?<!\p{L})(?:não encontr|nenhum)/iu;
const LIMIT = /(?:após|apos|depois|antes|até)\D{0,12}$/i;

// "lines": one departure per line, leaving then arriving, as the search
// writes them. "each": every time of the text is a departure, as in a question.
export function parseDepartures(
  text: string,
  mode: 'lines' | 'each' = 'lines',
): Departure[] {
  if (mode === 'each')
    return clockTimes(text)
      .filter(({ start }) => !NOT_A_DEPARTURE.test(text.slice(0, start)))
      .map(({ time }) => ({ leave: time, arrive: null, details: '' }));
  return text.split('\n').flatMap((line) => {
    const [first, second] = clockTimes(line);
    if (!first) return [];
    // Only before the first time: "nenhuma parada" may be a detail.
    const opening = line.slice(0, first.start);
    if (NOTHING_FOUND.test(opening) || LIMIT.test(opening)) return [];
    const length = second
      ? (minutes(second.time) - minutes(first.time) + DAY) % DAY
      : 0;
    const arrives = second && length > 0 && length <= LONGEST_TRIP;
    const last = arrives ? second : first;
    const details = [line.slice(0, first.start), line.slice(last.end)]
      .map(clean)
      .filter(Boolean)
      .join(', ');
    return [
      { leave: first.time, arrive: arrives ? second.time : null, details },
    ];
  });
}

// Minutes from the start of the day the departures are on, which is the day
// the family leaves, or else the day they arrive.
class Timeline {
  private readonly day: string;

  constructor(leaving?: ContextAppointment, goingTo?: ContextAppointment) {
    this.day = (leaving?.end ?? goingTo!.start).date;
  }

  at({ date, time }: ContextMoment): number {
    return daysBetween(this.day, date) * DAY + minutes(time);
  }

  leaves({ leave }: Departure): number {
    return minutes(leave);
  }

  // Before its departure, an arrival is on the next day.
  arrives({ leave, arrive }: Departure): number {
    const time = minutes(arrive!);
    return time < minutes(leave) ? time + DAY : time;
  }
}

type Pick =
  | { departure: Departure }
  | { none: 'leaves too early' | 'arrives too late' }
  | null;

// Pages mix routes: "13:15 a 14:15" beside buses of 2h30 is another route or a
// typo, and it was picked. A length well under the others' is left out of the
// pick, though still listed.
const SHORTEST_SHARE = 0.7;
const lengthOf = ({ leave, arrive }: Departure) =>
  (minutes(arrive!) - minutes(leave) + DAY) % DAY;

function plausible(departures: Departure[]): Departure[] {
  const lengths = departures
    .filter(({ arrive }) => arrive !== null)
    .map(lengthOf)
    .sort((a, b) => a - b);
  if (lengths.length < 3) return [...departures];
  const median = lengths[Math.floor(lengths.length / 2)];
  return departures.filter(
    (departure) =>
      departure.arrive === null ||
      lengthOf(departure) >= median * SHORTEST_SHARE,
  );
}

function pick(
  departures: Departure[],
  leaving?: ContextAppointment,
  goingTo?: ContextAppointment,
): Pick {
  if (!departures.length || (!leaving && !goingTo)) return null;
  const line = new Timeline(leaving, goingTo);
  let candidates = plausible(departures).sort(
    (a, b) => line.leaves(a) - line.leaves(b),
  );
  if (leaving && !isLodging(leaving)) {
    const earliest = line.at(leaving.end) + LEAVING_MARGIN;
    candidates = candidates.filter((d) => line.leaves(d) >= earliest);
    if (!candidates.length) return { none: 'leaves too early' };
  }

  const arriving = candidates.filter(({ arrive }) => arrive !== null);
  if (goingTo && arriving.length) {
    const start = line.at(goingTo.start);
    if (!isLodging(goingTo)) {
      const inTime = arriving.filter(
        (d) => line.arrives(d) <= start - ARRIVAL_MARGIN,
      );
      const latest = inTime.sort((a, b) => line.arrives(a) - line.arrives(b));
      const found = latest.at(-1);
      return found ? { departure: found } : { none: 'arrives too late' };
    }
    // A check-in opens rather than starts: a little late is as good as a
    // little early, and better than hours with the luggage.
    return closest(arriving, (d) => line.arrives(d) - start);
  }

  if (!leaving) return null;
  if (!isLodging(leaving)) return { departure: candidates[0] };
  const end = line.at(leaving.end);
  return closest(candidates, (d) => line.leaves(d) - end);
}

// The one that leaves earlier on a tie: the candidates come sorted.
function closest(
  departures: Departure[],
  distance: (departure: Departure) => number,
): Pick {
  let best = departures[0];
  for (const departure of departures)
    if (Math.abs(distance(departure)) < Math.abs(distance(best)))
      best = departure;
  return { departure: best };
}

export function pickDeparture(
  departures: Departure[],
  leaving?: ContextAppointment,
  goingTo?: ContextAppointment,
): Departure | null {
  const picked = pick(departures, leaving, goingTo);
  return picked && 'departure' in picked ? picked.departure : null;
}

const length = (mins: number) => {
  if (mins < 60) return `${mins} min`;
  const rest = mins % 60;
  return `${Math.floor(mins / 60)}h${rest ? String(rest).padStart(2, '0') : ''}`;
};

function when(moment: ContextMoment, day: string): string {
  if (moment.date === day) return `às ${moment.time}`;
  const [, month, date] = moment.date.split('-');
  return `às ${moment.time} de ${moment.weekday}, ${date}/${month}`;
}

function arrival(
  departure: Departure,
  goingTo: ContextAppointment,
  line: Timeline,
  day: string,
): string {
  const diff = line.arrives(departure) - line.at(goingTo.start);
  const start = when(goingTo.start, day);
  if (!isLodging(goingTo))
    return `chega ${length(-diff)} antes do compromisso ${goingTo.title}, ${start}`;
  const entry = `da entrada na hospedagem ${goingTo.title}, ${start}`;
  if (diff === 0) return `chega na hora ${entry}`;
  return diff < 0
    ? `chega ${length(-diff)} antes ${entry}`
    : `chega ${length(diff)} depois do início ${entry}`;
}

function reasons(
  departure: Departure,
  leaving?: ContextAppointment,
  goingTo?: ContextAppointment,
): string {
  const line = new Timeline(leaving, goingTo);
  const day = (leaving?.end ?? goingTo!.start).date;
  const arrives =
    departure.arrive && goingTo ? arrival(departure, goingTo, line, day) : null;
  let text: string;
  if (leaving && isLodging(leaving)) {
    text = `Dá para deixar a hospedagem ${leaving.title} até as ${leaving.end.time}`;
    if (arrives) text += `, e ele ${arrives}`;
  } else if (leaving) {
    const after = line.leaves(departure) - line.at(leaving.end);
    text = `Ele sai ${length(after)} depois do fim do compromisso ${leaving.title}, ${when(leaving.end, day)}`;
    if (arrives) text += `, e ${arrives}`;
  } else {
    text = `Ele ${arrives}`;
  }
  return departure.arrive
    ? `${text}.`
    : `${text}. A duração da viagem não é conhecida.`;
}

const written = ({ leave, arrive, details }: Departure) =>
  [arrive ? `${leave} a ${arrive}` : leave, details].filter(Boolean).join(', ');
const listed = (departures: Departure[]) => departures.map(written).join('; ');
const times = ({ leave, arrive }: Departure) =>
  arrive ? `${leave} a ${arrive}` : leave;

// The family may prefer another one, as a search page would show them all.
function others(departures: Departure[], picked: Departure): string {
  const rest = [
    ...new Set(
      [...departures]
        .sort((a, b) => minutes(a.leave) - minutes(b.leave))
        .filter((departure) => departure !== picked)
        .map(times)
        .filter((text) => text !== times(picked)),
    ),
  ];
  return rest.length ? ` Outras opções: ${rest.join('; ')}.` : '';
}

export function departureText(
  departures: Departure[],
  leaving?: ContextAppointment,
  goingTo?: ContextAppointment,
): string | null {
  const picked = pick(departures, leaving, goingTo);
  if (!picked) return null;
  if ('none' in picked) {
    const day = (leaving?.end ?? goingTo!.start).date;
    return picked.none === 'leaves too early'
      ? `Nenhum destes horários sai ao menos ${LEAVING_MARGIN} min depois do fim do compromisso ${leaving!.title}, ${when(leaving!.end, day)}: ${listed(departures)}.`
      : `Nenhum destes horários chega ao menos 1h antes do compromisso ${goingTo!.title}, ${when(goingTo!.start, day)}: ${listed(departures)}.`;
  }
  const { leave, arrive, details } = picked.departure;
  const name = `O melhor horário é o das ${leave}${arrive ? `, que chega às ${arrive}` : ''}${details ? ` (${details})` : ''}.`;
  return `${name} ${reasons(picked.departure, leaving, goingTo)}${others(departures, picked.departure)}`;
}
