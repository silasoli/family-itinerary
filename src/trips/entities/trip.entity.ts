import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export const END_NOT_BEFORE_START_CHECK = 'CHK_trips_end_not_before_start';

// The check is what keeps the dates in order when two edits race, each
// writing only the date it changed.
@Entity({ name: 'trips' })
@Check(END_NOT_BEFORE_START_CHECK, '"endDate" >= "startDate"')
export class Trip {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 100 })
  destination: string;

  // `date` columns come back as YYYY-MM-DD strings, so no time zone, the
  // server's or the phone's, can shift them.
  @Column({ type: 'date' })
  startDate: string;

  @Column({ type: 'date' })
  endDate: string;

  // 64 characters fit any IANA name, so a trip abroad needs no migration.
  @Column({ type: 'varchar', length: 64 })
  timeZone: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
