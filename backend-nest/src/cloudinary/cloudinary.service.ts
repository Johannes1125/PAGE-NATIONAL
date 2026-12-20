import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';

export type CloudinaryAsset = {
  url: string;
  publicId: string;
  resourceType: UploadApiResponse['resource_type'];
};

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);

  constructor(configService: ConfigService) {
    cloudinary.config({
      cloud_name: configService.get<string>('CLOUDINARY_CLOUD_NAME')?.trim(),
      api_key: configService.get<string>('CLOUDINARY_API_KEY')?.trim(),
      api_secret: configService.get<string>('CLOUDINARY_API_SECRET')?.trim(),
    });
  }

  async upload(
    file: Express.Multer.File,
    folder: string = 'page_portal',
  ): Promise<string | null> {
    return (await this.uploadAsset(file, folder))?.url ?? null;
  }

  async uploadWithPublicId(
    file: Express.Multer.File,
    folder: string = 'page_portal',
  ): Promise<{ imageUrl: string; imagePublicId: string } | null> {
    const asset = await this.uploadAsset(file, folder);
    return asset
      ? { imageUrl: asset.url, imagePublicId: asset.publicId }
      : null;
  }

  async uploadAsset(
    file: Express.Multer.File,
    folder: string,
  ): Promise<CloudinaryAsset | null> {
    try {
      return await new Promise<CloudinaryAsset>((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            folder,
            resource_type: 'auto',
          },
          (error, result) => {
            if (
              error ||
              !result?.secure_url ||
              !result.public_id ||
              !result.resource_type
            ) {
              reject(new Error('Upload did not return an asset.'));
              return;
            }
            resolve({
              url: result.secure_url,
              publicId: result.public_id,
              resourceType: result.resource_type,
            });
          },
        );
        uploadStream.once('error', reject);
        uploadStream.end(file.buffer);
      });
    } catch {
      this.logger.error(`Cloudinary upload failed in ${folder}.`);
      return null;
    }
  }

  async delete(
    publicId: string,
    resourceType: string = 'image',
  ): Promise<boolean> {
    try {
      const result = (await cloudinary.uploader.destroy(publicId, {
        resource_type: resourceType,
        invalidate: true,
      })) as { result?: string };
      return result.result === 'ok' || result.result === 'not found';
    } catch {
      this.logger.error('Cloudinary asset deletion failed.');
      return false;
    }
  }
}
