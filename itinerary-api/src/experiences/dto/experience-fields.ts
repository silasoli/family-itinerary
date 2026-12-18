import { IsBoolean, IsNotEmpty, IsUrl } from 'class-validator';
import {
  FieldOptions,
  optionalLine,
  optionalText,
  requestField,
  singleLineText,
} from '../../common/validation/fields';

export const ExperienceTitle = (options: FieldOptions = {}) =>
  singleLineText(options, 100, 'Fondue no Chez Pierre', {
    missing: 'Informe o título da experiência.',
    notText: 'O título deve ser um texto.',
    tooLong: 'O título pode ter até 100 caracteres.',
    multiline: 'O título deve ter uma linha só.',
  });

export const ExperiencePlace = () =>
  optionalLine(100, 'Gramado', {
    notText: 'O lugar deve ser um texto.',
    tooLong: 'O lugar pode ter até 100 caracteres.',
    multiline: 'O lugar deve ter uma linha só.',
  });

// Only web addresses: the app opens the link, and a javascript: or file: one
// would run or read something on the phone.
export const ExperienceLink = () =>
  optionalText(
    2000,
    'https://chezpierre.com.br',
    {
      notText: 'O link deve ser um texto.',
      tooLong: 'O link pode ter até 2000 caracteres.',
    },
    IsUrl(
      { protocols: ['http', 'https'], require_protocol: true },
      { message: 'O link deve começar com http:// ou https://.' },
    ),
  );

export const ExperienceNotes = () =>
  optionalText(1000, 'Reservar antes.', {
    notText: 'A observação deve ser um texto.',
    tooLong: 'A observação pode ter até 1000 caracteres.',
  });

// Optional on both DTOs: absent means "not yet" on creation and "keep" on an
// edit, but null is refused, never read as either.
export const ExperienceVisited = () =>
  requestField(
    { optional: true },
    { example: false, type: Boolean, description: '"Já fomos".' },
    IsNotEmpty({ message: 'Informe se a família já foi.' }),
    IsBoolean({
      message: 'O campo já fomos deve ser verdadeiro ou falso.',
    }),
  );
