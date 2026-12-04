import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MailTemplateRenderer } from './services/mail-template-renderer';
import { MailTransporterFactory } from './services/mail-transporter.factory';
import { MailerService } from './services/mailer.service';

@Module({
  imports: [ConfigModule],
  providers: [MailTransporterFactory, MailTemplateRenderer, MailerService],
  exports: [MailerService],
})
export class MailerModule {}
