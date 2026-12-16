import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AUTH_ERRORS } from '../constants/auth.errors';
import { ICurrentUser, IJwtPayload } from '../interfaces/jwt-payload.interface';

@Injectable()
export class AuthJwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET') as string,
    });
  }

  public validate(payload: IJwtPayload): ICurrentUser {
    if (!payload.sub) throw AUTH_ERRORS.INVALID_SESSION;
    return { id: payload.sub, email: payload.email };
  }
}
