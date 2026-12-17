import type { ContextAppointment } from '../../../src/chat/context';
import {
  departureText,
  parseDepartures,
  pickDeparture,
} from '../../../src/chat/departures';

const at = (time: string) => ({
  date: '2026-12-18',
  weekday: 'sexta-feira',
  time,
});
const appointment = (
  type: string,
  title: string,
  start: string,
  end: string,
): ContextAppointment => ({
  number: 1,
  type,
  title,
  start: at(start),
  end: at(end),
});
const RITTER = appointment('Hospedagem', 'Ritter Hotéis', '04:30', '12:00');
const SKY = appointment('Hospedagem', 'Sky Borges Hotel', '14:00', '12:00');
const FLIGHT = appointment(
  'Voo ou transporte',
  'Voo de volta',
  '18:00',
  '21:00',
);
const TOUR = appointment(
  'Refeição ou passeio',
  'Passeio de barco',
  '09:00',
  '12:00',
);

const FOUND = [
  '07:30 a 10:15, Citral, Rodoviária de Porto Alegre',
  '11:00 às 13:30, Citral, Rodoviária de Porto Alegre',
  '12:30 a 15:15, Citral, Rodoviária de Porto Alegre',
  '15:00 a 17:30, Citral, Rodoviária de Porto Alegre',
].join('\n');

describe('[UNIT] parseDepartures', () => {
  it('reads one departure per line: when it leaves, arrives, and the rest', () => {
    expect(parseDepartures(FOUND)[1]).toEqual({
      leave: '11:00',
      arrive: '13:30',
      details: 'Citral, Rodoviária de Porto Alegre',
    });
    expect(parseDepartures(FOUND)).toHaveLength(4);
  });

  it('leaves the arrival unknown when a line gives only a length', () => {
    expect(parseDepartures('13:00, 2h30 de viagem, Citral')).toEqual([
      { leave: '13:00', arrive: null, details: '2h30 de viagem, Citral' },
    ]);
  });

  it('reads every time of a question as a departure of its own', () => {
    expect(
      parseDepartures('tenho ônibus às 9h, 11h e 13h, qual pego?', 'each'),
    ).toEqual([
      { leave: '09:00', arrive: null, details: '' },
      { leave: '11:00', arrive: null, details: '' },
      { leave: '13:00', arrive: null, details: '' },
    ]);
  });

  it('reads none in a text with no time', () => {
    expect(parseDepartures('Não encontrei horários.')).toEqual([]);
  });
});

describe('[UNIT] pickDeparture', () => {
  const pick = (
    leaving?: ContextAppointment,
    goingTo?: ContextAppointment,
    found = FOUND,
    mode?: 'each',
  ) => pickDeparture(parseDepartures(found, mode), leaving, goingTo)?.leave;

  it('arrives closest to the check-in of the next lodging', () => {
    expect(pick(RITTER, SKY)).toBe('11:00');
  });

  it('arrives at least an hour before anything else, as late as it can', () => {
    expect(pick(undefined, FLIGHT)).toBe('12:30');
  });

  it('picks none when none arrives in time', () => {
    expect(
      pick(undefined, FLIGHT, '15:00 a 17:30, Citral\n16:00 a 18:30, Citral'),
    ).toBeUndefined();
  });

  it('leaves at least 30 minutes after something that is not a lodging ends', () => {
    expect(pick(TOUR, SKY)).toBe('12:30');
  });

  it('with no arrival, leaves closest to the end of the lodging, earlier on a tie', () => {
    expect(pick(RITTER, SKY, 'ônibus às 9h, 11h, 13h e 15h', 'each')).toBe(
      '11:00',
    );
  });

  it('picks none with nothing to go by', () => {
    expect(pick()).toBeUndefined();
    expect(pick(undefined, SKY, 'às 9h e 11h', 'each')).toBeUndefined();
  });
});

describe('[UNIT] departureText', () => {
  it('names the departure, its arrival, the rest of its line and the reasons', () => {
    expect(departureText(parseDepartures(FOUND), RITTER, SKY)).toBe(
      'O melhor horário é o das 11:00, que chega às 13:30 (Citral, Rodoviária de Porto Alegre). Dá para deixar a hospedagem Ritter Hotéis até as 12:00, e ele chega 30 min antes da entrada na hospedagem Sky Borges Hotel, às 14:00.',
    );
  });

  it('says when it arrives after the check-in opens', () => {
    expect(
      departureText(parseDepartures('12:30 a 15:15, Citral'), undefined, SKY),
    ).toBe(
      'O melhor horário é o das 12:30, que chega às 15:15 (Citral). Ele chega 1h15 depois do início da entrada na hospedagem Sky Borges Hotel, às 14:00.',
    );
  });

  it('says that the length is not known when no arrival is', () => {
    expect(
      departureText(
        parseDepartures('ônibus às 9h, 11h, 13h e 15h', 'each'),
        RITTER,
        SKY,
      ),
    ).toBe(
      'O melhor horário é o das 11:00. Dá para deixar a hospedagem Ritter Hotéis até as 12:00. A duração da viagem não é conhecida.',
    );
  });

  it('says that none arrives in time, and lists them', () => {
    expect(
      departureText(
        parseDepartures('16:00 a 18:30, Citral'),
        undefined,
        FLIGHT,
      ),
    ).toBe(
      'Nenhum destes horários chega a tempo do compromisso Voo de volta, às 18:00: 16:00 a 18:30, Citral.',
    );
  });

  it('gives nothing with nothing to go by', () => {
    expect(departureText(parseDepartures(FOUND))).toBeNull();
    expect(departureText([], RITTER, SKY)).toBeNull();
  });
});
