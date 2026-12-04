import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import {
  ICurrentUser,
  IRequestWithUser,
} from '../interfaces/jwt-payload.interface';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ICurrentUser => {
    const request = ctx.switchToHttp().getRequest<IRequestWithUser>();
    return request.user;
  },
);
