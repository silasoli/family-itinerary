import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity({ name: 'otp_codes' })
export class OtpCode {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Stored lowercased; indexed because every lookup filters by it.
  @Index()
  @Column()
  email: string;

  @Column()
  codeHash: string; // Never stored in clear text.

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'int', default: 0 })
  attempts: number; // Capped at maxAttempts.

  @Column({ type: 'timestamptz', nullable: true })
  consumedAt: Date | null; // null = not yet used.

  // Used to pick the newest code for an address. Postgres has no TTL index,
  // so expired rows just stop being consumable instead of being auto-removed.
  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
