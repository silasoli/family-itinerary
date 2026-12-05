import { AUTH_ERRORS } from '../../../../src/auth/constants/auth.errors';
import { AuthJwtGuard } from '../../../../src/auth/guards/auth-jwt.guard';

const USER = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  email: 'ana@example.com',
};

describe('[UNIT] AuthJwtGuard.handleRequest', () => {
  const guard = new AuthJwtGuard();

  it('returns the user of a valid session', () => {
    expect(guard.handleRequest(null, USER)).toBe(USER);
  });

  it.each([
    ['there is no token or it is expired', null, false],
    ['the strategy refused it', AUTH_ERRORS.INVALID_SESSION, false],
    ['passport failed', new Error('boom'), false],
    ['passport failed despite a user', new Error('boom'), USER],
  ])('throws AUTH-003 when %s', (_case, err, user) => {
    expect(() => guard.handleRequest(err, user)).toThrow(
      AUTH_ERRORS.INVALID_SESSION,
    );
  });

  it('answers AUTH-003 with status 401', () => {
    expect(AUTH_ERRORS.INVALID_SESSION.getStatus()).toBe(401);
    expect(AUTH_ERRORS.INVALID_SESSION.getResponse()).toEqual({
      id: 'AUTH-003',
      message: 'Sessão inválida. Entre de novo.',
    });
  });
});
