import { NestFactory } from '@nestjs/core';
import type { RequestListener } from 'http';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';

// Kept across invocations. A warm serverless container reuses the module.
let cached: RequestListener | null = null;

export async function createHandler(): Promise<RequestListener> {
  if (cached) return cached;

  const app = await NestFactory.create(AppModule);
  configureApp(app);

  // init rather than listen: the platform owns the socket.
  await app.init();

  cached = app.getHttpAdapter().getInstance() as RequestListener;
  return cached;
}
