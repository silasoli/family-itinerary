import type { ContextAppointment } from './context';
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

const minutes = (time: string) => {
  const [hours, mins] = time.split(':').map(Number);
  return hours * 60 + mins;
};
const isLodging = ({ type }: ContextAppointment) =>
  type === TYPE_LABELS.lodging;
const CONNECTORS =
  /^[\s,;:–—-]*(?:(?:às|as|a|até|e)\s+)?|(?:\s+(?:às|as|a|de|e))?[\s,;:–—-]*$/gi;
const clean = (text: string) => text.replace(CONNECTORS, '').trim();

// "found": one departure per line, leaving then arriving. "each": every time
// of the text is a departure, as in a question.
export function parseDepartures(
  text: string,
  mode: 'lines' | 'each' = 'lines',
): Departure[] {
  if (mode === 'each')
    return clockTimes(text).map(({ time }) => ({
      leave: time,
      arrive: null,
      details: '',
    }));
  return text.split('\n').flatMap((line) => {
    const [first, second] = clockTimes(line);
    if (!first) return [];
    const last = second ?? first;
    const details = [line.slice(0, first.start), line.slice(last.end)]
      .map(clean)
      .filter(Boolean)
      .join(', ');
    return [{ leave: first.time, arrive: second?.time ?? null, details }];
  });
}

export function pickDeparture(
  departures: Departure[],
  leaving?: ContextAppointment,
  goingTo?: ContextAppointment,
): Departure | null {
  let candidates = departures;
  if (leaving && !isLodging(leaving)) {
    const earliest = minutes(leaving.end.time) + LEAVING_MARGIN;
    candidates = candidates.filter(({ leave }) => minutes(leave) >= earliest);
  }

  const arriving = candidates.filter(({ arrive }) => arrive !== null);
  if (goingTo && arriving.length) {
    const start = minutes(goingTo.start.time);
    if (!isLodging(goingTo)) {
      const inTime = arriving.filter(
        ({ arrive }) => minutes(arrive!) <= start - ARRIVAL_MARGIN,
      );
      return inTime.at(-1) ?? null;
    }
    // A check-in opens rather than starts: a little late is as good as a
    // little early, and better than hours with the luggage.
    return closest(arriving, ({ arrive }) => minutes(arrive!) - start);
  }

  if (!leaving) return null;
  if (!isLodging(leaving)) return candidates[0] ?? null;
  const end = minutes(leaving.end.time);
  return closest(candidates, ({ leave }) => minutes(leave) - end);
}

// The earlier one on a tie.
function closest(
  departures: Departure[],
  distance: (departure: Departure) => number,
): Departure | null {
  let best: Departure | null = null;
  for (const departure of departures)
    if (!best || Math.abs(distance(departure)) < Math.abs(distance(best)))
      best = departure;
  return best;
}

const length = (mins: number) => {
  if (mins < 60) return `${mins} min`;
  const rest = mins % 60;
  return `${Math.floor(mins / 60)}h${rest ? String(rest).padStart(2, '0') : ''}`;
};

function arrival(arrive: string, goingTo: ContextAppointment): string {
  const start = goingTo.start.time;
  const diff = minutes(arrive) - minutes(start);
  if (!isLodging(goingTo))
    return `chega ${length(-diff)} antes do compromisso ${goingTo.title}, às ${start}`;
  const entry = `da entrada na hospedagem ${goingTo.title}, às ${start}`;
  if (diff === 0) return `chega na hora ${entry}`;
  return diff < 0
    ? `chega ${length(-diff)} antes ${entry}`
    : `chega ${length(diff)} depois do início ${entry}`;
}

function reasons(
  { leave, arrive }: Departure,
  leaving?: ContextAppointment,
  goingTo?: ContextAppointment,
): string {
  const arrives = arrive && goingTo ? arrival(arrive, goingTo) : null;
  let text: string;
  if (leaving && isLodging(leaving)) {
    text = `Dá para deixar a hospedagem ${leaving.title} até as ${leaving.end.time}`;
    if (arrives) text += `, e ele ${arrives}`;
  } else if (leaving) {
    const after = minutes(leave) - minutes(leaving.end.time);
    text = `Ele sai ${length(after)} depois do fim do compromisso ${leaving.title}, às ${leaving.end.time}`;
    if (arrives) text += `, e ${arrives}`;
  } else {
    text = `Ele ${arrives}`;
  }
  return arrive ? `${text}.` : `${text}. A duração da viagem não é conhecida.`;
}

export function departureText(
  departures: Departure[],
  leaving?: ContextAppointment,
  goingTo?: ContextAppointment,
): string | null {
  if (!departures.length || (!leaving && !goingTo)) return null;
  const picked = pickDeparture(departures, leaving, goingTo);
  if (!picked) {
    if (!goingTo || departures.every(({ arrive }) => arrive === null))
      return null;
    const listed = departures
      .map(({ leave, arrive, details }) =>
        [arrive ? `${leave} a ${arrive}` : leave, details]
          .filter(Boolean)
          .join(', '),
      )
      .join('; ');
    return `Nenhum destes horários chega a tempo do compromisso ${goingTo.title}, às ${goingTo.start.time}: ${listed}.`;
  }
  const { leave, arrive, details } = picked;
  const name = `O melhor horário é o das ${leave}${arrive ? `, que chega às ${arrive}` : ''}${details ? ` (${details})` : ''}.`;
  return `${name} ${reasons(picked, leaving, goingTo)}`;
}
