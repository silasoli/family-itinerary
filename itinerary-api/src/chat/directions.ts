import type { Appointment } from '../appointments/entities/appointment.entity';
import type { Trip } from '../trips/entities/trip.entity';

const folded = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

// A Google Maps link to an appointment, or null when it does not say where it
// is. With no origin, Google Maps starts from where the phone is, so the API
// never learns it.
export function directionsUrl(
  trip: Pick<Trip, 'destination'>,
  appointment: Pick<Appointment, 'type' | 'place' | 'address'>,
): string | null {
  const where = appointment.address || appointment.place;
  if (!where) return null;

  // A flight or a bus may leave from a city other than the trip's.
  const isComplete =
    appointment.type === 'transport' ||
    folded(where).includes(folded(trip.destination));
  const query = new URLSearchParams({
    api: '1',
    destination: isComplete ? where : `${where}, ${trip.destination}`,
    travelmode: 'driving',
  });
  return `https://www.google.com/maps/dir/?${query}`;
}
