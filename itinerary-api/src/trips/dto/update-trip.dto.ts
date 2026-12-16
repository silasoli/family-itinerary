import {
  TripDestination,
  TripEndDate,
  TripName,
  TripStartDate,
  TripTimeZone,
} from './trip-fields';

export class UpdateTripDto {
  @TripName({ optional: true })
  name?: string;

  @TripDestination({ optional: true })
  destination?: string;

  @TripStartDate({ optional: true })
  startDate?: string;

  @TripEndDate({ optional: true })
  endDate?: string;

  @TripTimeZone({ optional: true })
  timeZone?: string;
}
