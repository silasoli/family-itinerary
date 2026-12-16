import { Logger } from '@nestjs/common';

const MIN_SECRET_LENGTH = 32;

type Env = Record<string, unknown>;

const text = (env: Env, key: string): string =>
  typeof env[key] === 'string' ? env[key].trim() : '';

/**
 * Fail fast at boot when the environment is misconfigured. These messages are
 * developer-facing (they surface in logs during startup), so they stay in
 * English, unlike the end-user-facing API messages.
 */
export function validateEnv(env: Env): Env {
  const errors: string[] = [];
  const warnings: string[] = [];

  const databaseUrl = text(env, 'DATABASE_URL');
  if (!/^postgres(ql)?:\/\//.test(databaseUrl))
    errors.push(
      'DATABASE_URL is missing or is not a postgres:// or postgresql:// connection string.',
    );

  const jwtSecret = text(env, 'JWT_SECRET');
  if (!jwtSecret) errors.push('JWT_SECRET is missing.');
  else if (jwtSecret.length < MIN_SECRET_LENGTH)
    warnings.push(
      `JWT_SECRET is shorter than ${MIN_SECRET_LENGTH} characters; replace it with a longer secret.`,
    );

  if (!text(env, 'ALLOWED_EMAILS'))
    warnings.push(
      'ALLOWED_EMAILS is empty: nobody is allowed to log in until you list at least one address.',
    );

  if (!text(env, 'PORT'))
    warnings.push('PORT is empty; the app will not know which port to bind.');

  if (!text(env, 'CORS_ORIGINS'))
    warnings.push(
      'CORS_ORIGINS is empty: no front-end on another domain will be able to call the API.',
    );

  // Optional, so a missing key on Vercel never takes Today and the PDF down
  // with the chat.
  if (!text(env, 'OPENAI_API_KEY'))
    warnings.push(
      'OPENAI_API_KEY is empty: the chat answers CHAT-001 until you set it.',
    );

  const apiDocs = text(env, 'API_DOCS_ENABLED').toLowerCase();
  if (apiDocs && apiDocs !== 'true' && apiDocs !== 'false')
    warnings.push(
      'API_DOCS_ENABLED must be "true" or "false"; the API docs stay off.',
    );
  else if (apiDocs === 'true' && text(env, 'VERCEL_ENV') === 'production')
    warnings.push(
      'API_DOCS_ENABLED is ignored in production: the API docs stay off.',
    );

  const logger = new Logger('Env');
  warnings.forEach((warning) => logger.warn(warning));

  if (errors.length)
    throw new Error(`Invalid API configuration:\n- ${errors.join('\n- ')}`);

  return env;
}
