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

  it('leaves the arrival unknown when the second time is a length', () => {
    expect(parseDepartures('08:00, 2h, Citral')[0].arrive).toBeNull();
    expect(
      parseDepartures('08:00, cerca de 2h15, Citral')[0].arrive,
    ).toBeNull();
  });

  it.each([
    'Não encontrei horários de ônibus para Gramado após 12:00.',
    'Nenhum ônibus depois das 18:00.',
    'Saídas depois das 12:00:',
  ])('reads no departure in "%s"', (line) => {
    expect(parseDepartures(`${line}\n12:30 a 15:15, Citral`)).toEqual([
      { leave: '12:30', arrive: '15:15', details: 'Citral' },
    ]);
  });

  it('keeps a departure whose details say "nenhum"', () => {
    expect(
      parseDepartures(
        '08:00 a 10:30, Citral, nenhuma parada\n12:00 a 14:30, Bento, nenhum lugar marcado',
      ).map(({ leave }) => leave),
    ).toEqual(['08:00', '12:00']);
  });

  it('reads an arrival after midnight', () => {
    expect(parseDepartures('22:30 a 00:45, Citral')[0].arrive).toBe('00:45');
  });

  it.each<[string, string[]]>([
    [
      'o check-out é às 12h, tenho ônibus às 9h e 15h, qual pego?',
      ['09:00', '15:00'],
    ],
    [
      'qual ônibus pego para chegar antes das 14h, tenho às 9h e 11h?',
      ['09:00', '11:00'],
    ],
  ])('leaves out the limits written in a question: "%s"', (text, times) => {
    expect(parseDepartures(text, 'each').map(({ leave }) => leave)).toEqual(
      times,
    );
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

  it('leaves out of the pick a length well under the others, still listing it', () => {
    const text = departureText(
      parseDepartures(
        '10:00 a 12:30, Citral\n12:30 a 15:00, Citral\n13:15 a 14:15, Citral\n15:00 a 17:30, Citral',
      ),
      RITTER,
      SKY,
    );

    expect(text).toMatch(/^O melhor horário é o das 12:30/);
    expect(text).toMatch(/13:15 a 14:15/);
  });

  it('counts an arrival after midnight on the next day', () => {
    expect(
      pick(undefined, FLIGHT, '14:00 a 16:30, Citral\n22:30 a 00:45, Citral'),
    ).toBe('14:00');
  });

  it('goes by the times, whatever the order of the list', () => {
    expect(
      pick(
        undefined,
        FLIGHT,
        '09:00 a 11:00, Citral\n13:00 a 15:00, Citral\n10:00 a 12:00, Bento',
      ),
    ).toBe('13:00');
    expect(pick(TOUR, undefined, 'às 15h ou às 13h', 'each')).toBe('13:00');
    expect(pick(RITTER, undefined, 'às 13h ou às 11h', 'each')).toBe('11:00');
  });

  it('counts an appointment of the next day as the next day', () => {
    const next = {
      ...SKY,
      title: 'Pousada da Serra',
      start: { date: '2026-12-19', weekday: 'sábado', time: '08:00' },
    };

    expect(
      pick(RITTER, next, '22:00 a 06:30, Expresso\n12:30 a 15:00, Citral'),
    ).toBe('22:00');
  });

  it('picks none with nothing to go by', () => {
    expect(pick()).toBeUndefined();
    expect(pick(undefined, SKY, 'às 9h e 11h', 'each')).toBeUndefined();
  });
});

describe('[UNIT] departureText', () => {
  it('names the departure, its arrival, the rest of its line and the reasons', () => {
    expect(departureText(parseDepartures(FOUND), RITTER, SKY)).toBe(
      'O melhor horário é o das 11:00, que chega às 13:30 (Citral, Rodoviária de Porto Alegre). Dá para deixar a hospedagem Ritter Hotéis até as 12:00, e ele chega 30 min antes da entrada na hospedagem Sky Borges Hotel, às 14:00. Outras opções: 07:30 a 10:15; 12:30 a 15:15; 15:00 a 17:30.',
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
      'O melhor horário é o das 11:00. Dá para deixar a hospedagem Ritter Hotéis até as 12:00. A duração da viagem não é conhecida. Outras opções: 09:00; 13:00; 15:00.',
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
      'Nenhum destes horários chega ao menos 1h antes do compromisso Voo de volta, às 18:00: 16:00 a 18:30, Citral.',
    );
  });

  it('names the day of an appointment on another day', () => {
    const next = {
      ...SKY,
      title: 'Pousada da Serra',
      start: { date: '2026-12-19', weekday: 'sábado', time: '08:00' },
    };

    expect(
      departureText(parseDepartures('22:00 a 06:30, Expresso'), RITTER, next),
    ).toBe(
      'O melhor horário é o das 22:00, que chega às 06:30 (Expresso). Dá para deixar a hospedagem Ritter Hotéis até as 12:00, e ele chega 1h30 antes da entrada na hospedagem Pousada da Serra, às 08:00 de sábado, 19/12.',
    );
  });

  it('says that none leaves long enough after what ends before', () => {
    const tour = { ...TOUR, end: at('15:00') };

    expect(
      departureText(
        parseDepartures('08:00 a 10:00, Citral\n12:00 a 14:00, Citral'),
        tour,
        SKY,
      ),
    ).toBe(
      'Nenhum destes horários sai ao menos 30 min depois do fim do compromisso Passeio de barco, às 15:00: 08:00 a 10:00, Citral; 12:00 a 14:00, Citral.',
    );
  });

  it('lists the other options in time order, each once', () => {
    expect(
      departureText(
        parseDepartures(
          '13:00 a 15:30, Citral\n11:00 a 13:30, Citral\n09:00 a 11:30, Citral\n13:00 a 15:30, Citral',
        ),
        RITTER,
        SKY,
      ),
    ).toMatch(/Outras opções: 09:00 a 11:30; 13:00 a 15:30\.$/);
  });

  it('lists no other option when there is only one', () => {
    expect(
      departureText(parseDepartures('11:00 a 13:30, Citral'), RITTER, SKY),
    ).not.toMatch(/Outras opções/);
  });

  it('gives nothing with nothing to go by', () => {
    expect(departureText(parseDepartures(FOUND))).toBeNull();
    expect(departureText([], RITTER, SKY)).toBeNull();
  });
});
