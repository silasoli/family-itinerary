import { isApiDocsEnabled } from '../../../../src/common/config/api-docs.config';

describe('[UNIT] isApiDocsEnabled', () => {
  it('is off when API_DOCS_ENABLED is unset', () => {
    expect(isApiDocsEnabled({})).toBe(false);
  });

  it.each(['true', 'TRUE', ' true '])('is on when the flag is %p', (value) => {
    expect(isApiDocsEnabled({ API_DOCS_ENABLED: value })).toBe(true);
  });

  it.each(['false', '', 'yes', '1'])('is off when the flag is %p', (value) => {
    expect(isApiDocsEnabled({ API_DOCS_ENABLED: value })).toBe(false);
  });

  it('is on outside production when the flag is on', () => {
    expect(
      isApiDocsEnabled({ API_DOCS_ENABLED: 'true', VERCEL_ENV: 'preview' }),
    ).toBe(true);
  });

  it('is off in production even when the flag is on', () => {
    expect(
      isApiDocsEnabled({ API_DOCS_ENABLED: 'true', VERCEL_ENV: 'production' }),
    ).toBe(false);
  });
});
