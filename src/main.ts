import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';
import { SERVER_ERRORS } from './common/constants/server.errors';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const port = app.get(ConfigService).get<number>('PORT');
  if (!port) throw SERVER_ERRORS.MISSING_PORT;

  await app.listen(port);
}

void bootstrap();
