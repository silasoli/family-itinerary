import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { OtpCode } from '../entities/otp-code.entity';

const CODE_LENGTH = 6;
const CODE_HASH_ROUNDS = 10;
const DEFAULT_TTL_MINUTES = 10;
const DEFAULT_MAX_ATTEMPTS = 5;

@Injectable()
export class OtpService {
  constructor(
    @InjectRepository(OtpCode)
    private readonly otpRepository: Repository<OtpCode>,
    private readonly configService: ConfigService,
  ) {}

  public get ttlMinutes(): number {
    return Number(
      this.configService.get<string>('OTP_TTL_MINUTES') ?? DEFAULT_TTL_MINUTES,
    );
  }

  private get maxAttempts(): number {
    return Number(
      this.configService.get<string>('OTP_MAX_ATTEMPTS') ??
        DEFAULT_MAX_ATTEMPTS,
    );
  }

  // randomInt draws from the crypto pool, not Math.random.
  private generateCode(): string {
    return String(randomInt(0, 10 ** CODE_LENGTH)).padStart(CODE_LENGTH, '0');
  }

  // Issues a fresh code and drops any previous unconsumed one for the address.
  public async issue(email: string): Promise<string> {
    const normalized = email.toLowerCase().trim();
    const code = this.generateCode();

    await this.otpRepository.delete({
      email: normalized,
      consumedAt: IsNull(),
    });

    const record = this.otpRepository.create({
      email: normalized,
      codeHash: await bcrypt.hash(code, CODE_HASH_ROUNDS),
      expiresAt: new Date(Date.now() + this.ttlMinutes * 60 * 1000),
      attempts: 0,
      consumedAt: null,
    });
    await this.otpRepository.save(record);

    return code;
  }

  // Returns true only for a live, unconsumed, matching code.
  public async consume(email: string, code: string): Promise<boolean> {
    const normalized = email.toLowerCase().trim();

    const record = await this.otpRepository.findOne({
      where: {
        email: normalized,
        consumedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
      order: { createdAt: 'DESC' },
    });

    if (!record) return false;

    if (record.attempts >= this.maxAttempts) {
      await this.otpRepository.delete({ id: record.id });
      return false;
    }

    const matches = await bcrypt.compare(code, record.codeHash);

    if (!matches) {
      await this.otpRepository.update(
        { id: record.id },
        { attempts: record.attempts + 1 },
      );
      return false;
    }

    await this.otpRepository.update(
      { id: record.id },
      { consumedAt: new Date() },
    );

    return true;
  }
}
