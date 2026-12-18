import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptions } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, ValidateIf } from 'class-validator';
import { BlankAsNull, IsSingleLine, MaxCodePoints, Trim } from './validators';

// Each field's rules, shared by the create and edit DTOs. applyDecorators runs
// them in the order written, and the global pipe stops at the first that
// fails, so presence comes first: a missing detail gets one message.
export interface FieldOptions {
  optional?: boolean;
}

export function requestField(
  { optional = false }: FieldOptions,
  api: ApiPropertyOptions,
  ...rules: PropertyDecorator[]
): PropertyDecorator {
  return applyDecorators(
    ApiProperty({ ...api, required: !optional } as ApiPropertyOptions),
    // An absent field keeps its value in an edit, but null, "" or whitespace
    // is still refused as missing, which @IsOptional would let through.
    ...(optional
      ? [ValidateIf((_object: object, value: unknown) => value !== undefined)]
      : []),
    ...rules,
  );
}

export interface TextMessages {
  missing: string;
  notText: string;
  tooLong: string;
  multiline: string;
}

export function singleLineText(
  options: FieldOptions,
  maxLength: number,
  example: string,
  messages: TextMessages,
): PropertyDecorator {
  return requestField(
    options,
    { example, minLength: 1, maxLength },
    Trim(),
    IsNotEmpty({ message: messages.missing }),
    IsString({ message: messages.notText }),
    MaxCodePoints(maxLength, { message: messages.tooLong }),
    IsSingleLine({ message: messages.multiline }),
  );
}

export interface OptionalTextMessages {
  notText: string;
  tooLong: string;
}

// The same rules on creation and edit: absent, null, "" or whitespace all mean
// "no value", stored as NULL, so an edit can clear the detail.
export function optionalText(
  maxLength: number,
  example: string,
  messages: OptionalTextMessages,
  ...rules: PropertyDecorator[]
): PropertyDecorator {
  return applyDecorators(
    ApiProperty({
      example,
      maxLength,
      type: String,
      nullable: true,
      required: false,
    }),
    Trim(),
    BlankAsNull(),
    IsOptional(),
    IsString({ message: messages.notText }),
    MaxCodePoints(maxLength, { message: messages.tooLong }),
    ...rules,
  );
}

export interface OneLineMessages extends OptionalTextMessages {
  multiline: string;
}

export function optionalLine(
  maxLength: number,
  example: string,
  messages: OneLineMessages,
): PropertyDecorator {
  return optionalText(
    maxLength,
    example,
    messages,
    IsSingleLine({ message: messages.multiline }),
  );
}
