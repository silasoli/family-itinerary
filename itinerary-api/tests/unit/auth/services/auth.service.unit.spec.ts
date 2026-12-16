import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../../../../src/auth/services/auth.service';
import { OtpService } from '../../../../src/auth/services/otp.service';
import { MailerService } from '../../../../src/mailer/services/mailer.service';
import { UsersService } from '../../../../src/users/services/users.service';

const ALLOWED_EMAIL = 'ana@example.com';
const ALLOWED_EMAILS = 'ana@example.com, bruno@example.com';

const USER = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  email: ALLOWED_EMAIL,
  name: null,
  lastLoginAt: null,
};

describe('[UNIT] AuthService', () => {
  let service: AuthService;
  let usersService: jest.Mocked<UsersService>;
  let otpService: jest.Mocked<OtpService>;
  let mailerService: jest.Mocked<MailerService>;
  let jwtService: jest.Mocked<JwtService>;
  let configService: jest.Mocked<ConfigService>;

  beforeEach(async () => {
    usersService = {
      findOrCreateByEmail: jest.fn(),
      touchLastLogin: jest.fn(),
    } as unknown as jest.Mocked<UsersService>;
    otpService = {
      issue: jest.fn(),
      consume: jest.fn(),
      ttlMinutes: 10,
    } as unknown as jest.Mocked<OtpService>;
    mailerService = {
      sendWithTemplate: jest.fn(),
    } as unknown as jest.Mocked<MailerService>;
    jwtService = { sign: jest.fn() } as unknown as jest.Mocked<JwtService>;
    configService = {
      get: jest.fn().mockReturnValue(ALLOWED_EMAILS),
    } as unknown as jest.Mocked<ConfigService>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: OtpService, useValue: otpService },
        { provide: MailerService, useValue: mailerService },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('requestCode', () => {
    it('issues and emails a code to an address on the allow list', async () => {
      otpService.issue.mockResolvedValue('482913');

      await service.requestCode({ email: ALLOWED_EMAIL });

      expect(otpService.issue).toHaveBeenCalledWith(ALLOWED_EMAIL);
      expect(mailerService.sendWithTemplate).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ALLOWED_EMAIL,
          template: 'otp-code',
          context: expect.objectContaining({ code: '482913', ttlMinutes: 10 }),
        }),
      );
    });

    it('stays silent for an email that is not on the allow list', async () => {
      // Resolves rather than throwing: the controller answers 204 either way,
      // so the endpoint cannot be used to discover who is allowed in.
      await expect(
        service.requestCode({ email: 'stranger@example.com' }),
      ).resolves.toBeUndefined();

      expect(otpService.issue).not.toHaveBeenCalled();
      expect(mailerService.sendWithTemplate).not.toHaveBeenCalled();
    });

    it('swallows a mailer failure so an allowed address answers like a stranger', async () => {
      otpService.issue.mockResolvedValue('482913');
      mailerService.sendWithTemplate.mockRejectedValue(
        new Error('SMTP configuration is missing or incomplete.'),
      );

      // If this rejected, a listed address would answer 503 while an unlisted
      // one answers 204, and the difference would give away who is allowed in
      // any time the mail provider is down.
      await expect(
        service.requestCode({ email: ALLOWED_EMAIL }),
      ).resolves.toBeUndefined();
    });
  });

  describe('verifyCode', () => {
    it('creates the user on a first successful login and returns a token', async () => {
      otpService.consume.mockResolvedValue(true);
      usersService.findOrCreateByEmail.mockResolvedValue(USER as never);
      usersService.touchLastLogin.mockResolvedValue(USER as never);
      jwtService.sign.mockReturnValue('signed.jwt.token');

      const result = await service.verifyCode({
        email: ALLOWED_EMAIL,
        code: '482913',
      });

      expect(otpService.consume).toHaveBeenCalledWith(ALLOWED_EMAIL, '482913');
      expect(usersService.findOrCreateByEmail).toHaveBeenCalledWith(
        ALLOWED_EMAIL,
      );
      expect(usersService.touchLastLogin).toHaveBeenCalledWith(USER);
      expect(result).toEqual({
        id: USER.id,
        email: USER.email,
        accessToken: 'signed.jwt.token',
      });
    });

    it('rejects an email that is not on the allow list without checking the code', async () => {
      await expect(
        service.verifyCode({ email: 'stranger@example.com', code: '482913' }),
      ).rejects.toThrow();

      expect(otpService.consume).not.toHaveBeenCalled();
      expect(usersService.findOrCreateByEmail).not.toHaveBeenCalled();
    });

    it('rejects a wrong or expired code and creates nobody', async () => {
      otpService.consume.mockResolvedValue(false);

      await expect(
        service.verifyCode({ email: ALLOWED_EMAIL, code: '000000' }),
      ).rejects.toThrow();

      expect(usersService.findOrCreateByEmail).not.toHaveBeenCalled();
    });
  });
});
