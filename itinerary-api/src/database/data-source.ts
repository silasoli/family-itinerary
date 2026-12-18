import 'dotenv/config';
import { DataSource } from 'typeorm';
import { Appointment } from '../appointments/entities/appointment.entity';
import { OtpCode } from '../auth/entities/otp-code.entity';
import { Experience } from '../experiences/entities/experience.entity';
import { Trip } from '../trips/entities/trip.entity';
import { User } from '../users/user.entity';

// Standalone DataSource used only by the TypeORM CLI (migration:generate /
// migration:run / migration:revert). The running app configures TypeORM
// separately in app.module.ts. Export it exactly once: the CLI refuses a file
// with two DataSource exports, a default one included.
export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [User, OtpCode, Trip, Appointment, Experience],
  migrations: ['src/database/migrations/*.ts'],
  synchronize: false,
  // Neon requires TLS. Set DATABASE_SSL=false for a local plain Postgres.
  ssl:
    process.env.DATABASE_SSL === 'false'
      ? false
      : { rejectUnauthorized: false },
});
