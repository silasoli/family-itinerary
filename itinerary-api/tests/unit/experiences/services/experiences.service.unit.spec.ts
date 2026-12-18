import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EXPERIENCE_ERRORS } from '../../../../src/experiences/constants/experiences.errors';
import { CreateExperienceDto } from '../../../../src/experiences/dto/create-experience.dto';
import { UpdateExperienceDto } from '../../../../src/experiences/dto/update-experience.dto';
import { Experience } from '../../../../src/experiences/entities/experience.entity';
import {
  compareExperiences,
  ExperiencesService,
} from '../../../../src/experiences/services/experiences.service';

const ID = '6f1c2b9e-8a4d-4c55-9a3e-2f0b6f2d7a10';
const CREATED_AT = new Date('2026-12-17T21:04:11.512Z');

function anExperience(overrides: Partial<Experience> = {}): Experience {
  return Object.assign(new Experience(), {
    id: ID,
    title: 'Fondue no Chez Pierre',
    place: 'Gramado',
    link: 'https://chezpierre.com.br',
    notes: 'Reservar antes.',
    visited: false,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    ...overrides,
  });
}

function update(values: Partial<UpdateExperienceDto>): UpdateExperienceDto {
  return Object.assign(new UpdateExperienceDto(), values);
}

describe('[UNIT] ExperiencesService', () => {
  let service: ExperiencesService;
  let repository: jest.Mocked<Repository<Experience>>;

  beforeEach(async () => {
    repository = {
      create: jest.fn((data: Partial<Experience>) =>
        Object.assign(new Experience(), data),
      ),
      save: jest.fn((experience: Experience) =>
        Promise.resolve(
          Object.assign(experience, {
            id: ID,
            createdAt: CREATED_AT,
            updatedAt: CREATED_AT,
          }),
        ),
      ),
      find: jest.fn(),
      findOneBy: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    } as unknown as jest.Mocked<Repository<Experience>>;

    const moduleRef = await Test.createTestingModule({
      providers: [
        ExperiencesService,
        { provide: getRepositoryToken(Experience), useValue: repository },
      ],
    }).compile();
    service = moduleRef.get(ExperiencesService);
  });

  describe('findAll', () => {
    it('lists the ones not done first, each part by title, then by creation', async () => {
      const at = (minute: number) =>
        new Date(`2026-12-17T21:${String(minute).padStart(2, '0')}:00Z`);
      repository.find.mockResolvedValue([
        anExperience({ title: 'Lago Negro', visited: true, createdAt: at(1) }),
        anExperience({ title: 'snowland', createdAt: at(2) }),
        anExperience({ title: 'Ávila', createdAt: at(3) }),
        anExperience({ title: 'Café colonial', createdAt: at(5) }),
        anExperience({ title: 'Alpen Park', visited: true, createdAt: at(4) }),
        anExperience({ title: 'Café colonial', createdAt: at(4) }),
        anExperience({ title: 'Zoológico', createdAt: at(6) }),
      ]);

      const list = await service.findAll();

      expect(list.map((e) => [e.title, e.createdAt.getUTCMinutes()])).toEqual([
        ['Ávila', 3],
        ['Café colonial', 4],
        ['Café colonial', 5],
        ['snowland', 2],
        ['Zoológico', 6],
        ['Alpen Park', 4],
        ['Lago Negro', 1],
      ]);
    });

    it('returns an empty list when there is none', async () => {
      repository.find.mockResolvedValue([]);
      await expect(service.findAll()).resolves.toEqual([]);
    });
  });

  describe('compareExperiences', () => {
    it('ignores case and accents in the title', () => {
      expect(
        compareExperiences(
          anExperience({ title: 'agua' }),
          anExperience({ title: 'Água' }),
        ),
      ).toBe(0);
    });
  });

  describe('create', () => {
    it('saves the details, not done when visited is absent', async () => {
      const dto = Object.assign(new CreateExperienceDto(), {
        title: 'Snowland',
      });

      const saved = await service.create(dto);

      expect(repository.create).toHaveBeenCalledWith({
        title: 'Snowland',
        place: null,
        link: null,
        notes: null,
        visited: false,
      });
      expect(saved).toMatchObject({ id: ID, visited: false });
    });

    it('keeps visited when sent', async () => {
      const dto = Object.assign(new CreateExperienceDto(), {
        title: 'Lago Negro',
        place: 'Gramado',
        visited: true,
      });

      await service.create(dto);

      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ place: 'Gramado', visited: true }),
      );
    });
  });

  describe.each([
    ['findOne', (s: ExperiencesService, id: string) => s.findOne(id)],
    [
      'update',
      (s: ExperiencesService, id: string) =>
        s.update(id, update({ visited: true })),
    ],
    ['remove', (s: ExperiencesService, id: string) => s.remove(id)],
  ])('%s', (_name, call) => {
    it('refuses a malformed id with EXP-001 before any query', async () => {
      await expect(call(service, 'abc')).rejects.toBe(
        EXPERIENCE_ERRORS.NOT_FOUND,
      );
      expect(repository.findOneBy).not.toHaveBeenCalled();
      expect(repository.delete).not.toHaveBeenCalled();
    });

    it('refuses an unknown id with EXP-001', async () => {
      repository.findOneBy.mockResolvedValue(null);
      repository.delete.mockResolvedValue({ affected: 0, raw: [] });
      await expect(call(service, ID)).rejects.toBe(EXPERIENCE_ERRORS.NOT_FOUND);
    });
  });

  it('findOne returns the experience', async () => {
    const experience = anExperience();
    repository.findOneBy.mockResolvedValue(experience);
    await expect(service.findOne(ID)).resolves.toBe(experience);
    expect(repository.findOneBy).toHaveBeenCalledWith({ id: ID });
  });

  describe('update', () => {
    it('writes only the changed details and returns the row read again', async () => {
      const after = anExperience({ visited: true, updatedAt: new Date() });
      repository.findOneBy
        .mockResolvedValueOnce(anExperience())
        .mockResolvedValueOnce(after);

      const result = await service.update(
        ID,
        update({ title: 'Fondue no Chez Pierre', visited: true }),
      );

      expect(repository.update).toHaveBeenCalledWith(
        { id: ID },
        { visited: true },
      );
      expect(result).toBe(after);
    });

    it('clears place, link and notes sent as null', async () => {
      repository.findOneBy.mockResolvedValue(anExperience());

      await service.update(
        ID,
        update({ place: null, link: null, notes: null }),
      );

      expect(repository.update).toHaveBeenCalledWith(
        { id: ID },
        { place: null, link: null, notes: null },
      );
    });

    it('returns the row as it is, writing nothing, when nothing changes', async () => {
      const experience = anExperience();
      repository.findOneBy.mockResolvedValue(experience);

      const result = await service.update(
        ID,
        update({ title: experience.title, visited: false, place: 'Gramado' }),
      );

      expect(repository.update).not.toHaveBeenCalled();
      expect(result).toBe(experience);
    });

    it('refuses an experience deleted between the read and the write', async () => {
      repository.findOneBy
        .mockResolvedValueOnce(anExperience())
        .mockResolvedValueOnce(null);

      await expect(service.update(ID, update({ visited: true }))).rejects.toBe(
        EXPERIENCE_ERRORS.NOT_FOUND,
      );
    });
  });

  it('remove deletes the experience', async () => {
    repository.delete.mockResolvedValue({ affected: 1, raw: [] });
    await service.remove(ID);
    expect(repository.delete).toHaveBeenCalledWith({ id: ID });
  });
});
