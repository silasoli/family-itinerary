import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';
import { MAILER_ERRORS } from '../constants/mailer.errors';

@Injectable()
export class MailTransporterFactory {
  private readonly logger = new Logger(MailTransporterFactory.name);
  private transporter: nodemailer.Transporter<SMTPTransport.SentMessageInfo> | null =
    null;

  constructor(private readonly configService: ConfigService) {}

  public get from(): string {
    return this.configService.get<string>('MAIL_FROM') ?? '';
  }

  public create(): nodemailer.Transporter<SMTPTransport.SentMessageInfo> {
    if (this.transporter) return this.transporter;

    const host = this.configService.get<string>('MAIL_HOST');
    const user = this.configService.get<string>('MAIL_USER');
    const password = this.configService.get<string>('MAIL_PASSWORD');
    const port = Number(this.configService.get<string>('MAIL_PORT') ?? 587);

    if (!host || !user || !password || !this.from) {
      throw MAILER_ERRORS.MISSING_CONFIG;
    }

    const rejectUnauthorized =
      this.configService.get<string>('MAIL_TLS_REJECT_UNAUTHORIZED') !==
      'false';

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass: password },
      tls: { rejectUnauthorized },
    });

    this.logger.log(`SMTP transporter ready for ${host}:${port}`);

    if (!rejectUnauthorized) {
      this.logger.warn(
        'SMTP certificate verification is DISABLED. Local antivirus TLS interception is the usual reason; prefer running node with --use-system-ca instead, and never ship this setting.',
      );
    }

    return this.transporter;
  }
}
