import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateMessageDto {
  @IsNotEmpty({ message: 'conversation_id should not be empty' })
  @IsString({ message: 'conversation_id must be a string' })
  @MaxLength(255)
  conversation_id: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'number' && Number.isSafeInteger(value)
      ? String(value)
      : value,
  )
  @Matches(/^[1-9]\d{0,18}$/)
  receiver_id?: string;

  @IsOptional()
  @IsString({ message: 'text must be a string' })
  text?: string;

  @IsOptional()
  @IsString({ message: 'subject must be a string' })
  @MaxLength(255)
  subject?: string;
}
