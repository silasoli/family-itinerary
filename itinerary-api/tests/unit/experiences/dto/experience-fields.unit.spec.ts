import { describe, expect, it } from '@jest/globals';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateExperienceDto } from '../../../../src/experiences/dto/create-experience.dto';
import { UpdateExperienceDto } from '../../../../src/experiences/dto/update-experience.dto';
import { validationExceptionFactory } from '../../../../src/common/validation/validation-exception.factory';

// The options of the global pipe in configureApp().
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  stopAtFirstError: true,
  exceptionFactory: validationExceptionFactory,
});

type Dto = typeof CreateExperienceDto | typeof UpdateExperienceDto;

async function accept(metatype: Dto, body: object): Promise<object> {
  return (await pipe.transform(body, { type: 'body', metatype })) as object;
}

async function refuse(metatype: Dto, body: object): Promise<string[]> {
  try {
    await pipe.transform(body, { type: 'body', metatype });
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    const response = (error as BadRequestException).getResponse() as {
      id: string;
      message: string[];
    };
    expect(response.id).toBe('VAL-001');
    return response.message;
  }
  throw new Error('expected a refusal');
}

const full = {
  title: 'Fondue no Chez Pierre',
  place: 'Gramado',
  link: 'https://chezpierre.com.br',
  notes: 'Reservar antes.\nLevar casaco.',
  visited: false,
};

describe('CreateExperienceDto', () => {
  it('accepts every detail, the note keeping its line break', async () => {
    await expect(accept(CreateExperienceDto, full)).resolves.toEqual(full);
  });

  it('accepts only a title, leaving visited absent', async () => {
    const dto = await accept(CreateExperienceDto, { title: 'Snowland' });
    expect(dto).toEqual({ title: 'Snowland' });
  });

  it('trims whitespace around every text', async () => {
    const dto = await accept(CreateExperienceDto, {
      title: '  Snowland\t',
      place: ' Gramado ',
      link: ' https://snowland.com.br ',
      notes: '\n ir cedo \n',
    });
    expect(dto).toMatchObject({
      title: 'Snowland',
      place: 'Gramado',
      link: 'https://snowland.com.br',
      notes: 'ir cedo',
    });
  });

  it.each([undefined, null, '', '   '])(
    'refuses a title of %p as missing',
    async (title) => {
      await expect(refuse(CreateExperienceDto, { title })).resolves.toEqual([
        'Informe o título da experiência.',
      ]);
    },
  );

  it.each(['place', 'link', 'notes'])(
    'saves %s as null when blank or null',
    async (field) => {
      for (const value of [null, '', '  ']) {
        const dto = await accept(CreateExperienceDto, {
          title: 'Snowland',
          [field]: value,
        });
        expect(dto).toMatchObject({ [field]: null });
      }
    },
  );

  it('counts code points, so an accented title of 100 fits', async () => {
    await accept(CreateExperienceDto, { title: 'é'.repeat(100) });
    await accept(CreateExperienceDto, { title: '😀'.repeat(100) });
  });

  it.each([
    ['title', 101, 'O título pode ter até 100 caracteres.'],
    ['place', 101, 'O lugar pode ter até 100 caracteres.'],
    ['notes', 1001, 'A observação pode ter até 1000 caracteres.'],
  ])('refuses %s over its limit', async (field, length, message) => {
    const body = { title: 'Snowland', [field]: 'é'.repeat(length) };
    await expect(refuse(CreateExperienceDto, body)).resolves.toEqual([message]);
  });

  it('accepts a link of 2000 and refuses one of 2001', async () => {
    const link = (size: number) =>
      'https://a.com/' + 'x'.repeat(size - 'https://a.com/'.length);
    await accept(CreateExperienceDto, { title: 'X', link: link(2000) });
    await expect(
      refuse(CreateExperienceDto, { title: 'X', link: link(2001) }),
    ).resolves.toEqual(['O link pode ter até 2000 caracteres.']);
  });

  it.each([
    ['title', 'O título deve ter uma linha só.'],
    ['place', 'O lugar deve ter uma linha só.'],
  ])('refuses a line break in %s', async (field, message) => {
    const body = { title: 'Snowland', [field]: 'Linha um\nlinha dois' };
    await expect(refuse(CreateExperienceDto, body)).resolves.toEqual([message]);
  });

  it.each([
    'chezpierre.com.br',
    'ftp://chezpierre.com.br',
    'javascript:alert(1)',
    'file:///sdcard/x',
    'https://chez\npierre.com.br',
  ])('refuses the link %p', async (link) => {
    await expect(
      refuse(CreateExperienceDto, { title: 'X', link }),
    ).resolves.toEqual(['O link deve começar com http:// ou https://.']);
  });

  it.each([
    ['title', 'O título deve ser um texto.'],
    ['place', 'O lugar deve ser um texto.'],
    ['link', 'O link deve ser um texto.'],
    ['notes', 'A observação deve ser um texto.'],
  ])('refuses %s that is not text', async (field, message) => {
    const body = { title: 'Snowland', [field]: 42 };
    await expect(refuse(CreateExperienceDto, body)).resolves.toEqual([message]);
  });

  it.each([
    [null, 'Informe se a família já foi.'],
    ['true', 'O campo já fomos deve ser verdadeiro ou falso.'],
    [1, 'O campo já fomos deve ser verdadeiro ou falso.'],
  ])('refuses visited %p', async (visited, message) => {
    await expect(
      refuse(CreateExperienceDto, { title: 'X', visited }),
    ).resolves.toEqual([message]);
  });

  it('refuses an unknown field, naming it', async () => {
    await expect(
      refuse(CreateExperienceDto, { title: 'X', tripId: 'abc' }),
    ).resolves.toEqual(['O campo tripId não é permitido.']);
  });

  it('lists every problem in one refusal', async () => {
    const messages = await refuse(CreateExperienceDto, {
      link: 'site',
      visited: 'sim',
    });
    expect(messages).toEqual(
      expect.arrayContaining([
        'Informe o título da experiência.',
        'O link deve começar com http:// ou https://.',
        'O campo já fomos deve ser verdadeiro ou falso.',
      ]),
    );
    expect(messages).toHaveLength(3);
  });
});

describe('UpdateExperienceDto', () => {
  it('accepts an empty edit', async () => {
    await expect(accept(UpdateExperienceDto, {})).resolves.toEqual({});
  });

  it('accepts visited alone, the mark of the list', async () => {
    await expect(
      accept(UpdateExperienceDto, { visited: true }),
    ).resolves.toEqual({ visited: true });
  });

  it.each([null, '', '  '])(
    'refuses a title of %p as missing',
    async (title) => {
      await expect(refuse(UpdateExperienceDto, { title })).resolves.toEqual([
        'Informe o título da experiência.',
      ]);
    },
  );

  it('refuses an unknown field, naming it', async () => {
    await expect(
      refuse(UpdateExperienceDto, { visited: true, createdAt: 'x' }),
    ).resolves.toEqual(['O campo createdAt não é permitido.']);
  });

  it('refuses visited sent as null', async () => {
    await expect(
      refuse(UpdateExperienceDto, { visited: null }),
    ).resolves.toEqual(['Informe se a família já foi.']);
  });

  it('clears place, link and notes sent as null or blank', async () => {
    const dto = await accept(UpdateExperienceDto, {
      place: null,
      link: '',
      notes: '   ',
    });
    expect(dto).toEqual({ place: null, link: null, notes: null });
  });

  it('applies the same limits as on creation', async () => {
    await expect(
      refuse(UpdateExperienceDto, { notes: 'a'.repeat(1001), link: 'x' }),
    ).resolves.toEqual(
      expect.arrayContaining([
        'A observação pode ter até 1000 caracteres.',
        'O link deve começar com http:// ou https://.',
      ]),
    );
  });
});
