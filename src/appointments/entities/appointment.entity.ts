import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Trip } from '../../trips/entities/trip.entity';
import type { AppointmentType } from '../constants/appointment-types';

export const END_AFTER_START_CHECK = 'CHK_appointments_end_after_start';

// Times are clock times at the destination, kept as a date and a time with no
// zone: a timestamp column would come back as a Date shifted to the server's
// zone. A date plus a time is a zoneless timestamp in Postgres, so the check
// compares clock times, which is what keeps the end after the start when an
// edit of the start races an edit of the end.
@Entity({ name: 'appointments' })
@Check(
  END_AFTER_START_CHECK,
  '("endDate" + "endTime") > ("startDate" + "startTime")',
)
export class Appointment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  tripId: string;

  @ManyToOne(() => Trip, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tripId' })
  trip?: Trip;

  // Checked against APPOINTMENT_TYPES in code, so a new type needs no
  // migration.
  @Column({ type: 'varchar', length: 20 })
  type: AppointmentType;

  @Column({ type: 'varchar', length: 100 })
  title: string;

  @Column({ type: 'date' })
  startDate: string;

  @Column({ type: 'time', precision: 0 })
  startTime: string;

  @Column({ type: 'date' })
  endDate: string;

  @Column({ type: 'time', precision: 0 })
  endTime: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  place: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  address: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  bookingCode: string | null;

  @Column({ type: 'varchar', length: 2000, nullable: true })
  notes: string | null;

  @Column({ type: 'varchar', length: 2000, nullable: true })
  link: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
