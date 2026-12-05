import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'users' })
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Stored lowercased; one account per address. The unique constraint is the
  // index too: a separate @Index would add a second, identical one.
  @Column({ unique: true })
  email: string;

  // Login never collects a name, so it starts null and can be filled later.
  @Column({ type: 'varchar', nullable: true })
  name: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
