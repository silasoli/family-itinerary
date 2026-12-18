import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { Repository } from 'typeorm';
import { EXPERIENCE_ERRORS } from '../constants/experiences.errors';
import { CreateExperienceDto } from '../dto/create-experience.dto';
import { UpdateExperienceDto } from '../dto/update-experience.dto';
import { Experience } from '../entities/experience.entity';

const EDITABLE_FIELDS = ['title', 'place', 'link', 'notes', 'visited'] as const;

type ExperienceChanges = Partial<
  Pick<Experience, (typeof EDITABLE_FIELDS)[number]>
>;

// Sorted here rather than with ORDER BY, whose result for titles depends on
// the database collation, which may differ between Neon and the local Postgres.
const byTitle = new Intl.Collator('pt-BR', { sensitivity: 'base' });

export function compareExperiences(a: Experience, b: Experience): number {
  return (
    Number(a.visited) - Number(b.visited) ||
    byTitle.compare(a.title, b.title) ||
    a.createdAt.getTime() - b.createdAt.getTime()
  );
}

@Injectable()
export class ExperiencesService {
  constructor(
    @InjectRepository(Experience)
    private readonly repository: Repository<Experience>,
  ) {}

  public async findAll(): Promise<Experience[]> {
    const experiences = await this.repository.find();
    return experiences.sort(compareExperiences);
  }

  public async findOne(id: string): Promise<Experience> {
    // Postgres would answer a malformed uuid with an error, not "not found".
    if (!isUUID(id)) throw EXPERIENCE_ERRORS.NOT_FOUND;

    const experience = await this.repository.findOneBy({ id });
    if (!experience) throw EXPERIENCE_ERRORS.NOT_FOUND;
    return experience;
  }

  public async create(dto: CreateExperienceDto): Promise<Experience> {
    return this.repository.save(
      this.repository.create({
        title: dto.title,
        place: dto.place ?? null,
        link: dto.link ?? null,
        notes: dto.notes ?? null,
        visited: dto.visited ?? false,
      }),
    );
  }

  // No lock: an experience has no rule across rows, and the last write wins.
  public async update(
    id: string,
    dto: UpdateExperienceDto,
  ): Promise<Experience> {
    const experience = await this.findOne(id);

    const changes: ExperienceChanges = {};
    for (const field of EDITABLE_FIELDS) {
      const value = dto[field];
      if (value !== undefined && value !== experience[field])
        Object.assign(changes, { [field]: value });
    }

    // Nothing written, so "last changed" stays where it was.
    if (Object.keys(changes).length === 0) return experience;

    // Only the changed columns, so two edits of different details both stay.
    await this.repository.update({ id }, changes);
    return this.findOne(id);
  }

  public async remove(id: string): Promise<void> {
    if (!isUUID(id)) throw EXPERIENCE_ERRORS.NOT_FOUND;

    const { affected } = await this.repository.delete({ id });
    if (!affected) throw EXPERIENCE_ERRORS.NOT_FOUND;
  }
}
