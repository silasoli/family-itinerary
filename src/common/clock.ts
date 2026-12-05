import { Injectable } from '@nestjs/common';

// The one source of "now", provided so tests can fix the moment.
@Injectable()
export class Clock {
  public now(): Date {
    return new Date();
  }
}
