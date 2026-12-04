import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { OtpCode } from '../../../../src/auth/entities/otp-code.entity';
import { OtpService } from '../../../../src/auth/services/otp.service';

const EMAIL = 'ana@example.com';

function buildRecord(overrides: Partial<OtpCode> = {}): OtpCode {
  return {
    id: 'otp-1',
    email: EMAIL,
    codeHash: 'hash',
    expiresAt: new Date(Date.now() + 60_000),
    attempts: 0,
    consumedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

describe('[UNIT] OtpService', () => {
  let service: OtpService;
  let repository: jest.Mocked<Repository<OtpCode>>;

  beforeEach(async () => {
    repository = {
      delete: jest.fn().mockResolvedValue({ affected: 0 }),
      create: jest.fn().mockImplementation((value: OtpCode) => value),
      save: jest
        .fn()
        .mockImplementation((value: OtpCode) => Promise.resolve(value)),
      findOne: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    } as unknown as jest.Mocked<Repository<OtpCode>>;

    const configService = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as jest.Mocked<ConfigService>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OtpService,
        { provide: getRepositoryToken(OtpCode), useValue: repository },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<OtpService>(OtpService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('issue', () => {
    it('drops previous unconsumed codes, stores a hashed code, and returns the plain one', async () => {
      const code = await service.issue(EMAIL);

      expect(code).toMatch(/^\d{6}$/);
      expect(repository.delete).toHaveBeenCalledWith(
        expect.objectContaining({ email: EMAIL }),
      );

      const saved = repository.save.mock.calls[0][0] as OtpCode;
      expect(saved.codeHash).not.toEqual(code);
      await expect(bcrypt.compare(code, saved.codeHash)).resolves.toBe(true);
      expect(saved.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });
  });

  describe('consume', () => {
    it('returns false when there is no live code', async () => {
      repository.findOne.mockResolvedValue(null);

      await expect(service.consume(EMAIL, '123456')).resolves.toBe(false);
      expect(repository.update).not.toHaveBeenCalled();
    });

    it('deletes the record and returns false once attempts hit the limit', async () => {
      repository.findOne.mockResolvedValue(buildRecord({ attempts: 5 }));

      await expect(service.consume(EMAIL, '123456')).resolves.toBe(false);
      expect(repository.delete).toHaveBeenCalledWith({ id: 'otp-1' });
    });

    it('increments attempts and returns false on a wrong code', async () => {
      const codeHash = await bcrypt.hash('123456', 10);
      repository.findOne.mockResolvedValue(
        buildRecord({ codeHash, attempts: 2 }),
      );

      await expect(service.consume(EMAIL, '000000')).resolves.toBe(false);
      expect(repository.update).toHaveBeenCalledWith(
        { id: 'otp-1' },
        { attempts: 3 },
      );
    });

    it('marks the code consumed and returns true on a match', async () => {
      const codeHash = await bcrypt.hash('123456', 10);
      repository.findOne.mockResolvedValue(buildRecord({ codeHash }));

      await expect(service.consume(EMAIL, '123456')).resolves.toBe(true);
      expect(repository.update).toHaveBeenCalledWith(
        { id: 'otp-1' },
        { consumedAt: expect.any(Date) },
      );
    });
  });
});
