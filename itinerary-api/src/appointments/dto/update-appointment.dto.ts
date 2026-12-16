import type { AppointmentType } from '../constants/appointment-types';
import {
  AppointmentAddress,
  AppointmentBookingCode,
  AppointmentEnd,
  AppointmentLink,
  AppointmentNotes,
  AppointmentPlace,
  AppointmentStart,
  AppointmentTitle,
  AppointmentTypeField,
} from './appointment-fields';

// An absent detail keeps its value. A required one sent as null, "" or
// whitespace is refused as missing; an optional one is cleared.
export class UpdateAppointmentDto {
  @AppointmentTypeField({ optional: true })
  type?: AppointmentType;

  @AppointmentTitle({ optional: true })
  title?: string;

  @AppointmentStart({ optional: true })
  start?: string;

  @AppointmentEnd({ optional: true })
  end?: string;

  @AppointmentPlace()
  place?: string | null;

  @AppointmentAddress()
  address?: string | null;

  @AppointmentBookingCode()
  bookingCode?: string | null;

  @AppointmentNotes()
  notes?: string | null;

  @AppointmentLink()
  link?: string | null;
}
