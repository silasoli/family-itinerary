import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as dotenv from 'dotenv';
import { AppointmentsModule } from './appointments/appointments.module';
import { AuthModule } from './auth/auth.module';
import { ChatModule } from './chat/chat.module';
import { ExperiencesModule } from './experiences/experiences.module';
import { validateEnv } from './common/config/env.validation';
import { THROTTLER_OPTIONS } from './common/constants/throttler.options';
import { HealthModule } from './health/health.module';
import { MailerModule } from './mailer/mailer.module';
import { PdfModule } from './pdf/pdf.module';
import { TodayModule } from './today/today.module';
import { TripsModule } from './trips/trips.module';
import { UsersModule } from './users/users.module';

dotenv.config();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot(THROTTLER_OPTIONS),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres' as const,
        url: configService.get<string>('DATABASE_URL'),
        autoLoadEntities: true,
        synchronize: false,
        migrationsRun: false,
        // Neon requires TLS. Set DATABASE_SSL=false for a local plain Postgres.
        ssl:
          configService.get<string>('DATABASE_SSL') === 'false'
            ? false
            : { rejectUnauthorized: false },
      }),
    }),
    HealthModule,
    UsersModule,
    AuthModule,
    MailerModule,
    TripsModule,
    AppointmentsModule,
    TodayModule,
    PdfModule,
    ChatModule,
    ExperiencesModule,
  ],
  providers: [
    // Registering the guard is what actually enforces the rate limits. Without
    // it ThrottlerModule is configured but never consulted.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
