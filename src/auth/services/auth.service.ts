import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { MailerService } from '../../mailer/services/mailer.service';
import { UsersService } from '../../users/services/users.service';
import { AUTH_ERRORS } from '../constants/auth.errors';
import { LoginResponseDto } from '../dto/login-response.dto';
import { RequestOtpDto } from '../dto/request-otp.dto';
import { VerifyOtpDto } from '../dto/verify-otp.dto';
import { IJwtPayload } from '../interfaces/jwt-payload.interface';
import { OtpService } from './otp.service';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private allowList: Set<string> | null = null;

  constructor(
    private readonly usersService: UsersService,
    private readonly otpService: OtpService,
    private readonly mailerService: MailerService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  // Who may log in, from ALLOWED_EMAILS (comma separated). Memoized.
  private isAllowed(email: string): boolean {
    if (!this.allowList) {
      const raw = this.configService.get<string>('ALLOWED_EMAILS') ?? '';
      this.allowList = new Set(
        raw
          .split(',')
          .map((entry) => entry.toLowerCase().trim())
          .filter(Boolean),
      );
    }

    return this.allowList.has(email.toLowerCase().trim());
  }

  public async requestCode(dto: RequestOtpDto): Promise<void> {
    if (!this.isAllowed(dto.email)) {
      this.logger.warn(
        `Login code requested for an address not on the allow list: ${dto.email}`,
      );
      return;
    }

    const email = dto.email.toLowerCase().trim();
    const code = await this.otpService.issue(email);

    try {
      await this.mailerService.sendWithTemplate({
        to: email,
        subject: 'Seu código de acesso ao Family Itinerary',
        template: 'otp-code',
        context: {
          code,
          ttlMinutes: this.otpService.ttlMinutes,
        },
      });
    } catch (error) {
      // Don't expose mail failures: an allowed address would then answer
      // differently from a stranger, giving away who is on the list.
      this.logger.error(
        `Failed to send the login code to ${email}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  public async verifyCode(dto: VerifyOtpDto): Promise<LoginResponseDto> {
    // Unknown address fails exactly like a wrong code: don't let the endpoint
    // be used to probe who is on the allow list.
    if (!this.isAllowed(dto.email)) throw AUTH_ERRORS.INVALID_LOGIN;

    const email = dto.email.toLowerCase().trim();

    const isValid = await this.otpService.consume(email, dto.code);
    if (!isValid) throw AUTH_ERRORS.INVALID_LOGIN;

    const user = await this.usersService.findOrCreateByEmail(email);
    await this.usersService.touchLastLogin(user);

    const payload: IJwtPayload = { sub: user.id, email: user.email };

    return new LoginResponseDto({
      id: user.id,
      email: user.email,
      accessToken: this.jwtService.sign(payload),
    });
  }
}
