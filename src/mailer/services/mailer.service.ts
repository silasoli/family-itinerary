import { Injectable, Logger } from '@nestjs/common';
import { MailTemplateRenderer } from './mail-template-renderer';
import { MailTransporterFactory } from './mail-transporter.factory';

export interface SendTemplateMailInput {
  to: string;
  subject: string;
  template: string;
  context?: Record<string, unknown>;
}

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);

  constructor(
    private readonly factory: MailTransporterFactory,
    private readonly renderer: MailTemplateRenderer,
  ) {}

  public async sendWithTemplate(input: SendTemplateMailInput): Promise<void> {
    const html = this.renderer.render(input.template, input.context ?? {});
    const transporter = this.factory.create();

    await transporter.sendMail({
      from: this.factory.from,
      to: input.to,
      subject: input.subject,
      html,
    });

    this.logger.debug(`Email "${input.template}" sent to ${input.to}`);
  }
}
