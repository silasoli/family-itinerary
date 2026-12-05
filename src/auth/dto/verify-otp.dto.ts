import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsNumberString, Length } from 'class-validator';

export class VerifyOtpDto {
  @ApiProperty({ example: 'familia@example.com' })
  @IsEmail({}, { message: 'Esse e-mail não parece válido.' })
  @IsNotEmpty({ message: 'Informe seu e-mail.' })
  email: string;

  @ApiProperty({ example: '482913', minLength: 6, maxLength: 6 })
  @Length(6, 6, { message: 'O código tem 6 dígitos.' })
  @IsNumberString({}, { message: 'O código tem apenas números.' })
  @IsNotEmpty({ message: 'Informe o código.' })
  code: string;
}
