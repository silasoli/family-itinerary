import { Logger } from '@nestjs/common';
import { validateEnv } from '../../../../src/common/config/env.validation';

// A complete environment that produces no warning of its own.
const BASE_ENV = {
  DATABASE_URL: 'postgresql://user:password@localhost:5432/itinerary',
  JWT_SECRET: 'x'.repeat(32),
  ALLOWED_EMAILS: 'ana@example.com',
  PORT: '3000',
  CORS_ORIGINS: 'http://localhost:3001',
};

const INVALID_FLAG_WARNING =
  'API_DOCS_ENABLED must be "true" or "false"; the API docs stay off.';
const IGNORED_IN_PRODUCTION_WARNING =
  'API_DOCS_ENABLED is ignored in production: the API docs stay off.';

describe('[UNIT] validateEnv - API_DOCS_ENABLED', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });

  afterEach(() => warn.mockRestore());

  it('does not warn when the flag is unset', () => {
    validateEnv(BASE_ENV);

    expect(warn).not.toHaveBeenCalled();
  });

  it.each(['true', 'false', ' TRUE '])(
    'does not warn when the flag is %p',
    (value) => {
      validateEnv({ ...BASE_ENV, API_DOCS_ENABLED: value });

      expect(warn).not.toHaveBeenCalled();
    },
  );

  it('warns when the flag is neither "true" nor "false"', () => {
    validateEnv({ ...BASE_ENV, API_DOCS_ENABLED: 'yes' });

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(INVALID_FLAG_WARNING);
  });

  it('warns that the flag is ignored in production', () => {
    validateEnv({
      ...BASE_ENV,
      API_DOCS_ENABLED: 'true',
      VERCEL_ENV: 'production',
    });

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(IGNORED_IN_PRODUCTION_WARNING);
  });

  it('does not warn in production when the flag is off', () => {
    validateEnv({
      ...BASE_ENV,
      API_DOCS_ENABLED: 'false',
      VERCEL_ENV: 'production',
    });

    expect(warn).not.toHaveBeenCalled();
  });
});
