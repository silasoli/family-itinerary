import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

export const OPENAI_CLIENT = Symbol('OPENAI_CLIENT');

export const openAiClientProvider: Provider = {
  provide: OPENAI_CLIENT,
  inject: [ConfigService],
  // `new OpenAI()` throws without a key, which would stop the whole app from
  // booting; with no key the chat answers CHAT-001 instead (research R2).
  useFactory: (configService: ConfigService): OpenAI | null => {
    const apiKey = configService.get<string>('OPENAI_API_KEY');
    return apiKey ? new OpenAI({ apiKey, maxRetries: 0 }) : null;
  },
};
