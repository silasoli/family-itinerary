import { Injectable, Logger } from '@nestjs/common';
import * as ejs from 'ejs';
import * as fs from 'fs';
import * as path from 'path';
import { MAILER_ERRORS } from '../constants/mailer.errors';

@Injectable()
export class MailTemplateRenderer {
  private readonly logger = new Logger(MailTemplateRenderer.name);
  private readonly templatesDir = path.join(__dirname, '..', 'templates');

  public render(template: string, context: Record<string, unknown>): string {
    const templatePath = path.join(this.templatesDir, `${template}.ejs`);

    if (!fs.existsSync(templatePath)) {
      this.logger.error(`Template not found: ${templatePath}`);
      throw MAILER_ERRORS.TEMPLATE_NOT_FOUND;
    }

    const content = fs.readFileSync(templatePath, 'utf-8');
    return ejs.render(content, context);
  }
}
