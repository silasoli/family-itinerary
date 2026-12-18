import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsObject,
  IsString,
  ValidateNested,
} from 'class-validator';
import { requestField } from '../../common/validation/fields';
import { MaxCodePoints, Trim } from '../../common/validation/validators';

const MESSAGE_MAX_LENGTH = 500;
const ANSWER_MAX_LENGTH = 2000;
export const HISTORY_MAX_SIZE = 10;
const MISSING = 'Escreva uma mensagem.';
const INVALID_HISTORY = 'A conversa anterior é inválida.';

export class ChatExchangeDto {
  @requestField(
    {},
    {
      example: 'Qual ônibus pego para Gramado amanhã?',
      minLength: 1,
      maxLength: MESSAGE_MAX_LENGTH,
    },
    Trim(),
    IsNotEmpty({ message: 'Escreva a pergunta anterior.' }),
    IsString({ message: 'Escreva a pergunta anterior.' }),
    MaxCodePoints(MESSAGE_MAX_LENGTH, {
      message: 'A pergunta anterior pode ter até 500 caracteres.',
    }),
  )
  question: string;

  @requestField(
    {},
    {
      example: 'O melhor horário é o das 11:00, que chega às 13:30.',
      minLength: 1,
      maxLength: ANSWER_MAX_LENGTH,
    },
    Trim(),
    IsNotEmpty({ message: 'Escreva a resposta anterior.' }),
    IsString({ message: 'Escreva a resposta anterior.' }),
    MaxCodePoints(ANSWER_MAX_LENGTH, {
      message: 'A resposta anterior pode ter até 2000 caracteres.',
    }),
  )
  answer: string;
}

export class ChatRequestDto {
  @requestField(
    {},
    {
      example: 'O que temos amanhã?',
      minLength: 1,
      maxLength: MESSAGE_MAX_LENGTH,
      description: 'The question, trimmed. Line breaks are allowed.',
    },
    Trim(),
    IsNotEmpty({ message: MISSING }),
    IsString({ message: MISSING }),
    MaxCodePoints(MESSAGE_MAX_LENGTH, {
      message: 'A mensagem pode ter até 500 caracteres.',
    }),
  )
  message: string;

  @requestField(
    { optional: true },
    {
      type: [ChatExchangeDto],
      maxItems: HISTORY_MAX_SIZE,
      description:
        'The last exchanges shown in the chat, oldest first, so the AI understands a follow-up question. Never stored.',
    },
    IsArray({ message: INVALID_HISTORY }),
    ArrayMaxSize(HISTORY_MAX_SIZE, {
      message: 'A conversa anterior pode ter até 10 perguntas.',
    }),
    IsObject({ each: true, message: INVALID_HISTORY }),
    ValidateNested({ each: true }),
    Type(() => ChatExchangeDto),
  )
  history?: ChatExchangeDto[];
}
