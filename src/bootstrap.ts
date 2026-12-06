import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import hpp from 'hpp';
import { SwaggerTheme, SwaggerThemeNameEnum } from 'swagger-themes';
import { isApiDocsEnabled } from './common/config/api-docs.config';
import { AllExceptionsFilter } from './common/exception-filters/http-exception.filter';
import { TypeormExceptionFilter } from './common/exception-filters/typeorm-exception.filter';
import { validationExceptionFactory } from './common/validation/validation-exception.factory';

export function configureApp(app: INestApplication): void {
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
      referrerPolicy: { policy: 'no-referrer' },
      frameguard: { action: 'deny' },
    }),
  );

  // Express 5 parses req.query again at each read, so the last value hpp
  // keeps of a repeated parameter would be lost: pin one parsed copy first.
  app.use((req: Request, _res: Response, next: NextFunction) => {
    Object.defineProperty(req, 'query', {
      value: req.query,
      writable: true,
      enumerable: true,
      configurable: true,
    });
    next();
  });
  app.use(hpp());

  // CORS: only the origins listed in CORS_ORIGINS (comma separated) may call us.
  const allowedOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin as string)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'), false);
      }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      // Handlers get the DTO instance, so @Transform (trimming) reaches them.
      transform: true,
      // One message per field: its first failing rule. Decorators apply
      // bottom-up, so the presence check goes closest to the property.
      stopAtFirstError: true,
      exceptionFactory: validationExceptionFactory,
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter(), new TypeormExceptionFilter());

  // The docs are public, so they are only served outside production.
  if (isApiDocsEnabled()) setupSwagger(app);
}

function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Family Itinerary API')
    .setDescription('Base API for the Family Itinerary app')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  const theme = new SwaggerTheme();

  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
      filter: true,
      docExpansion: false,
    },
    customSiteTitle: 'Family Itinerary API Docs',
    customfavIcon:
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.0/favicon-32x32.png',
    // CDN served because the serverless deploy does not ship static files.
    customCssUrl: [
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.0/swagger-ui.min.css',
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.5/swagger-ui-standalone-preset.min.css',
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.5/swagger-ui.css',
    ],
    customJs: [
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.0/swagger-ui-bundle.js',
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.0/swagger-ui-standalone-preset.js',
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.0/swagger-ui-init.js',
    ],
    customCss: theme.getBuffer(SwaggerThemeNameEnum.DARK),
  });
}
