import {
  TripDestination,
  TripEndDate,
  TripName,
  TripStartDate,
  TripTimeZone,
} from './trip-fields';

export class CreateTripDto {
  @TripName()
  name: string;

  @TripDestination()
  destination: string;

  @TripStartDate()
  startDate: string;

  @TripEndDate()
  endDate: string;

  @TripTimeZone()
  timeZone: string;
}
