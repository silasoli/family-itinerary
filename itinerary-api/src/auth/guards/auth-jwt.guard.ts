import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AUTH_ERRORS } from '../constants/auth.errors';
import { ICurrentUser } from '../interfaces/jwt-payload.interface';

@Injectable()
export class AuthJwtGuard extends AuthGuard('jwt') {
  // Passport answers a bare English 401; every session failure must reach the
  // app as AUTH-003.
  handleRequest<TUser = ICurrentUser>(
    err: unknown,
    user: TUser | false,
  ): TUser {
    if (err || !user) throw AUTH_ERRORS.INVALID_SESSION;
    return user;
  }
}
