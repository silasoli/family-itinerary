export interface IJwtPayload {
  sub: string;
  email: string;
}

export interface ICurrentUser {
  id: string;
  email: string;
}

export interface IRequestWithUser extends Request {
  user: ICurrentUser;
}
