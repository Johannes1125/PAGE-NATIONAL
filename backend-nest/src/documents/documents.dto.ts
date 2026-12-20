import { LibraryDocumentType } from '@prisma/client';
import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export const MAX_LIBRARY_PDF_BYTES = 50 * 1024 * 1024;

export class DocumentMetadataDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 200)
  title!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 200)
  author!: string;

  @IsEnum(LibraryDocumentType)
  type!: LibraryDocumentType;

  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(9999)
  year!: number | null;
}

export class PublishDocumentDto extends DocumentMetadataDto {
  @IsUUID('4')
  id!: string;
}

export class DraftDocumentMetadataDto extends PartialType(
  DocumentMetadataDto,
) {}

export class PublishDocumentsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsObject({ each: true })
  @ArrayUnique((document: PublishDocumentDto | null) =>
    typeof document?.id === 'string' ? document.id.toLowerCase() : document?.id,
  )
  @ValidateNested({ each: true })
  @Type(() => PublishDocumentDto)
  documents!: PublishDocumentDto[];
}

export class DocumentSelectionDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  ids!: string[];
}
