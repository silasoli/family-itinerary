import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  // Creates the user on first login; afterwards just returns the existing row.
  public async findOrCreateByEmail(email: string): Promise<User> {
    const normalized = email.toLowerCase().trim();

    const existing = await this.userRepository.findOne({
      where: { email: normalized },
    });
    if (existing) return existing;

    const user = this.userRepository.create({
      email: normalized,
      name: null,
      lastLoginAt: null,
    });

    return this.userRepository.save(user);
  }

  public async touchLastLogin(user: User): Promise<User> {
    user.lastLoginAt = new Date();
    return this.userRepository.save(user);
  }
}
