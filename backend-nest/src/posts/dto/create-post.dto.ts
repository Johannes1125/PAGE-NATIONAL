import {
  IsISO8601,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreatePostDto {
  @IsNotEmpty({ message: 'title should not be empty' })
  @IsString({ message: 'title must be a string' })
  @MaxLength(255, { message: 'title must be at most 255 characters' })
  title: string;

  @IsNotEmpty({ message: 'category should not be empty' })
  @IsIn(['article', 'research', 'journal', 'announcement'], {
    message:
      'category must be either article, research, journal, or announcement',
  })
  category: string;

  @IsNotEmpty({ message: 'content_html should not be empty' })
  @IsString({ message: 'content_html must be a string' })
  content_html: string;

  @IsOptional()
  @IsString({ message: 'excerpt must be a string' })
  excerpt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  featured_image_alt?: string;

  @IsOptional()
  @IsString({ message: 'assigned_members must be a string' })
  @MaxLength(255, {
    message: 'assigned_members must be at most 255 characters',
  })
  assigned_members?: string;

  @IsOptional()
  @IsISO8601(
    { strict: true },
    { message: 'scheduled_at must be a valid date string' },
  )
  scheduled_at?: string;

  @IsNotEmpty({ message: 'status should not be empty' })
  @IsIn(['draft', 'pending', 'published'], {
    message: 'status must be either draft, pending, or published',
  })
  status: string;
}
