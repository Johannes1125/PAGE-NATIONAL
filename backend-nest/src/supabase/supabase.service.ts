import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const libraryBucketName = 'library-documents';

@Injectable()
export class SupabaseService {
  private readonly logger = new Logger(SupabaseService.name);
  private storage?: SupabaseClient['storage'];

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
    const supabaseKey =
      this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY') ||
      this.configService.get<string>('SUPABASE_KEY');

    if (!supabaseUrl || !supabaseKey) {
      this.logger.error(
        'Supabase credentials are not defined in environment variables.',
      );
    } else {
      this.storage = createClient(supabaseUrl, supabaseKey).storage;
    }
  }

  private libraryBucket() {
    if (!this.storage) {
      throw new ServiceUnavailableException('Document storage is unavailable.');
    }
    return this.storage;
  }

  async uploadLibraryPdf(path: string, buffer: Buffer) {
    const storage = this.libraryBucket();
    let result = await storage.getBucket(libraryBucketName);
    if (result.error) {
      await storage.createBucket(libraryBucketName, { public: false });
      result = await storage.getBucket(libraryBucketName);
    }
    if (result.error || result.data.public) {
      this.logger.error(
        'Document uploads require a private library-documents bucket.',
      );
      throw new ServiceUnavailableException('Document storage is unavailable.');
    }
    const { error } = await storage
      .from(libraryBucketName)
      .upload(path, buffer, {
        contentType: 'application/pdf',
        upsert: false,
      });
    if (error) {
      this.logger.error(`Library PDF upload failed: ${error.message}`);
      throw new ServiceUnavailableException(
        'Could not store the PDF. Please retry.',
      );
    }
  }

  async readLibraryPdf(path: string) {
    const { data, error } = await this.libraryBucket()
      .from(libraryBucketName)
      .download(path);
    if (error) {
      this.logger.error(`Library PDF read failed: ${error.message}`);
      throw new ServiceUnavailableException(
        'Could not read the PDF. Please retry.',
      );
    }
    return data;
  }

  async removeLibraryPdf(path: string) {
    const { error } = await this.libraryBucket()
      .from(libraryBucketName)
      .remove([path]);
    if (error) {
      throw new Error(error.message);
    }
  }

  async upload(
    file: Express.Multer.File,
    bucket: string = 'governance',
    folder: string = 'cbl',
  ): Promise<string | null> {
    try {
      if (!this.storage) {
        throw new Error('Supabase client is not initialized.');
      }

      // Ensure bucket exists (optional, errors silently if unauthorized or already exists)
      try {
        await this.storage.createBucket(bucket, { public: true });
      } catch {
        // Silently ignore
      }

      const fileExt = file.originalname.split('.').pop();
      const uniqueName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
      const filePath = folder ? `${folder}/${uniqueName}` : uniqueName;

      const { error } = await this.storage
        .from(bucket)
        .upload(filePath, file.buffer, {
          contentType: file.mimetype,
          upsert: true,
        });

      if (error) {
        this.logger.error(`Supabase upload failed: ${error.message}`);
        return null;
      }

      // Get public URL
      const { data: urlData } = this.storage
        .from(bucket)
        .getPublicUrl(filePath);

      return urlData?.publicUrl || null;
    } catch (error) {
      this.logger.error('Supabase upload exception.', error);
      return null;
    }
  }
}
