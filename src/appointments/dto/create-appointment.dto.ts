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

export class CreateAppointmentDto {
  @AppointmentTypeField()
  type: AppointmentType;

  @AppointmentTitle()
  title: string;

  @AppointmentStart()
  start: string;

  @AppointmentEnd()
  end: string;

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
