import { Logger } from '@nestjs/common';
import { validateEnv } from '../../../../src/common/config/env.validation';

// A complete environment that produces no warning of its own.
const BASE_ENV = {
  DATABASE_URL: 'postgresql://user:password@localhost:5432/itinerary',
  JWT_SECRET: 'x'.repeat(32),
  ALLOWED_EMAILS: 'ana@example.com',
  PORT: '3000',
  CORS_ORIGINS: 'http://localhost:3001',
  AI_API_KEY: 'gsk_test-key',
};

const AI_KEY_WARNING =
  'AI_API_KEY is empty: the chat answers CHAT-001 until you set it.';
const AI_BASE_URL_WARNING =
  'AI_BASE_URL does not start with https://: the AI key would travel unencrypted.';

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

describe('[UNIT] validateEnv - AI variables', () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });

  afterEach(() => warn.mockRestore());

  describe('AI_API_KEY', () => {
    it('warns once and boots when the key is missing', () => {
      const env: Record<string, unknown> = { ...BASE_ENV };
      delete env.AI_API_KEY;

      expect(() => validateEnv(env)).not.toThrow();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(AI_KEY_WARNING);
    });

    it.each(['', '   '])('warns once and boots when the key is %p', (value) => {
      expect(() =>
        validateEnv({ ...BASE_ENV, AI_API_KEY: value }),
      ).not.toThrow();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(AI_KEY_WARNING);
    });

    it('does not warn when the key is set', () => {
      validateEnv(BASE_ENV);

      expect(warn).not.toHaveBeenCalled();
    });
  });

  describe('AI_BASE_URL', () => {
    it('does not warn when it is unset', () => {
      validateEnv(BASE_ENV);

      expect(warn).not.toHaveBeenCalled();
    });

    it('does not warn when it starts with https://', () => {
      validateEnv({
        ...BASE_ENV,
        AI_BASE_URL: 'https://api.groq.com/openai/v1',
      });

      expect(warn).not.toHaveBeenCalled();
    });

    it.each([
      'http://api.groq.com/openai/v1',
      'api.groq.com/openai/v1',
      'ftp://api.groq.com/openai/v1',
    ])('warns once when it is %p, and boots', (value) => {
      expect(() =>
        validateEnv({ ...BASE_ENV, AI_BASE_URL: value }),
      ).not.toThrow();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(AI_BASE_URL_WARNING);
    });
  });

  describe('AI_MODEL', () => {
    it.each(['', 'openai/gpt-oss-20b', 'not a model'])(
      'is not checked: %p gives no warning',
      (value) => {
        expect(() =>
          validateEnv({ ...BASE_ENV, AI_MODEL: value }),
        ).not.toThrow();
        expect(warn).not.toHaveBeenCalled();
      },
    );
  });

  describe("the key's value", () => {
    const KEY = 'gsk_never-in-a-log-9f3a';

    // Every other check fails, so every message the function can write is
    // looked at, with the key set alongside them.
    it.each([
      ['a missing JWT_SECRET', { JWT_SECRET: '' }],
      ['a short JWT_SECRET', { JWT_SECRET: 'short' }],
    ])('is in no warning or error, with %s', (_case, jwt) => {
      let error = '';
      try {
        validateEnv({
          AI_API_KEY: KEY,
          AI_BASE_URL: 'http://api.groq.com/openai/v1',
          DATABASE_URL: 'mysql://localhost',
          ALLOWED_EMAILS: '',
          PORT: '',
          CORS_ORIGINS: '',
          API_DOCS_ENABLED: 'yes',
          ...jwt,
        });
      } catch (thrown) {
        error = (thrown as Error).message;
      }

      expect(error).toContain('DATABASE_URL');
      expect(warn).toHaveBeenCalled();
      warn.mock.calls.forEach((args) =>
        expect(JSON.stringify(args)).not.toContain(KEY),
      );
      expect(error).not.toContain(KEY);
    });
  });
});
