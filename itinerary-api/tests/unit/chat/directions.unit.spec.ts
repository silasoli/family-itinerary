import { directionsUrl } from '../../../src/chat/directions';
import { chatAppointment, exampleTrip } from './helpers/chat-fixtures';

type Details = Parameters<typeof chatAppointment>[3];

const urlOf = (details: Details, trip = exampleTrip()) =>
  directionsUrl(
    trip,
    chatAppointment(
      'Passeio de barco',
      '2026-12-21T09:00',
      '2026-12-21T13:00',
      details,
    ),
  );

const destinationOf = (details: Details, trip = exampleTrip()) =>
  new URL(urlOf(details, trip) ?? '').searchParams.get('destination');

describe('[UNIT] directionsUrl', () => {
  it('opens the way by car in Google Maps, with no starting point', () => {
    expect(urlOf({ place: 'Terminal Náutico' })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Terminal+N%C3%A1utico%2C+Salvador&travelmode=driving',
    );
  });

  it('prefers the address to the place', () => {
    expect(
      destinationOf({
        place: 'Pousada Mar Azul',
        address: 'Rua das Flores, 10, Barra',
      }),
    ).toBe('Rua das Flores, 10, Barra, Salvador');
  });

  it('is null with no address and no place', () => {
    expect(urlOf({})).toBeNull();
  });

  it.each([
    ['as it is', 'Pelourinho, Salvador', 'Salvador'],
    ['in another case', 'Barra, SALVADOR', 'Salvador'],
    ['without its accents', 'Centro, Sao Luis', 'São Luís'],
    ['with accents the trip lacks', 'Centro, São Luís', 'Sao Luis'],
  ])(
    'does not repeat a destination the text holds %s',
    (_case, place, city) => {
      expect(destinationOf({ place }, exampleTrip({ destination: city }))).toBe(
        place,
      );
    },
  );

  it('never adds the destination to a transport, which may leave from another city', () => {
    expect(
      destinationOf({ type: 'transport', place: 'Aeroporto de Guarulhos' }),
    ).toBe('Aeroporto de Guarulhos');
  });

  it('keeps a text with special characters inside the destination', () => {
    const address = 'Rua A&B #10?\nPraia=Norte';
    const url = new URL(urlOf({ address }) ?? '');

    expect(url.searchParams.get('destination')).toBe(`${address}, Salvador`);
    expect([...url.searchParams.keys()]).toEqual([
      'api',
      'destination',
      'travelmode',
    ]);
    expect(url.hash).toBe('');
  });
});
