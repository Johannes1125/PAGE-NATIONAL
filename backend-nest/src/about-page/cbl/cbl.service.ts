import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { Prisma } from '@prisma/client';
import { SupabaseService } from '../../supabase/supabase.service';
import { CreateCblArticleDto } from './dto/create-cbl-article.dto';
import { UpdateCblArticleDto } from './dto/update-cbl-article.dto';
import { CreateGovernanceDocumentDto } from './dto/create-governance-document.dto';
import { UpdateGovernanceDocumentDto } from './dto/update-governance-document.dto';

export type CblUser = { id: bigint; name?: string | null; email: string };

@Injectable()
export class CblService {
  constructor(
    private prisma: PrismaService,
    private supabase: SupabaseService,
  ) {}

  // ── ARTICLES METHODS ──────────────────────────────────────────────────────

  async getArticles(
    pageStr?: string,
    limitStr?: string,
    includeArchived = false,
  ) {
    const where = includeArchived ? {} : { status: { not: 'archived' } };

    if (pageStr || limitStr) {
      const page = parseInt(pageStr || '1', 10);
      const limit = parseInt(limitStr || '10', 10);
      const skip = (page - 1) * limit;

      const [articles, totalItems] = await Promise.all([
        this.prisma.cbl_articles.findMany({
          where,
          orderBy: { sort_order: 'asc' },
          skip,
          take: limit,
        }),
        this.prisma.cbl_articles.count({ where }),
      ]);

      return {
        success: true,
        data: articles,
        meta: {
          page,
          limit,
          totalPages: Math.ceil(totalItems / limit) || 1,
          totalItems,
        },
        message: 'Articles retrieved successfully.',
      };
    }

    const articles = await this.prisma.cbl_articles.findMany({
      where,
      orderBy: { sort_order: 'asc' },
    });
    return {
      success: true,
      data: articles,
      meta: {
        page: 1,
        limit: articles.length || 10,
        totalPages: 1,
        totalItems: articles.length,
      },
      message: 'Articles retrieved successfully.',
    };
  }

  async getArchivedArticles(pageStr?: string, limitStr?: string) {
    const where = { status: 'archived' };

    if (pageStr || limitStr) {
      const page = parseInt(pageStr || '1', 10);
      const limit = parseInt(limitStr || '10', 10);
      const skip = (page - 1) * limit;

      const [articles, totalItems] = await Promise.all([
        this.prisma.cbl_articles.findMany({
          where,
          orderBy: { updated_at: 'desc' },
          skip,
          take: limit,
        }),
        this.prisma.cbl_articles.count({ where }),
      ]);

      return {
        success: true,
        data: articles,
        meta: {
          page,
          limit,
          totalPages: Math.ceil(totalItems / limit) || 1,
          totalItems,
        },
        message: 'Archived articles retrieved successfully.',
      };
    }

    const articles = await this.prisma.cbl_articles.findMany({
      where,
      orderBy: { updated_at: 'desc' },
    });
    return {
      success: true,
      data: articles,
      meta: {
        page: 1,
        limit: articles.length || 10,
        totalPages: 1,
        totalItems: articles.length,
      },
      message: 'Archived articles retrieved successfully.',
    };
  }

  async getArticleById(id: string) {
    const article = await this.prisma.cbl_articles.findUnique({
      where: { id },
    });
    if (!article) {
      throw new NotFoundException(`CBL Article with ID ${id} not found.`);
    }
    return {
      success: true,
      data: article,
      message: 'Article retrieved successfully.',
    };
  }

  async createArticle(
    dto: CreateCblArticleDto,
    user: CblUser,
    ipAddress: string,
  ) {
    const count = await this.prisma.cbl_articles.count({
      where: { status: { not: 'archived' } },
    });

    // Check if article_number already exists to prevent duplicate entries
    const existing = await this.prisma.cbl_articles.findFirst({
      where: { article_number: dto.article_number },
    });
    if (existing) {
      throw new BadRequestException(
        `Article number "${dto.article_number}" already exists.`,
      );
    }

    const article = await this.prisma.cbl_articles.create({
      data: {
        article_number: dto.article_number,
        article_name: dto.article_name,
        article_description: dto.article_description,
        sort_order: dto.sort_order ?? count + 1,
        status: 'active',
      },
    });

    await this.logActivity(user.id, `Created CBL Article`, ipAddress);
    await this.syncToCblSection();

    return {
      success: true,
      data: article,
      message: 'Article created successfully.',
    };
  }

  async updateArticle(
    id: string,
    dto: UpdateCblArticleDto,
    user: CblUser,
    ipAddress: string,
  ) {
    const existing = await this.prisma.cbl_articles.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`CBL Article with ID ${id} not found.`);
    }

    if (dto.article_number && dto.article_number !== existing.article_number) {
      const duplicate = await this.prisma.cbl_articles.findFirst({
        where: { article_number: dto.article_number },
      });
      if (duplicate) {
        throw new BadRequestException(
          `Article number "${dto.article_number}" already exists.`,
        );
      }
    }

    const article = await this.prisma.cbl_articles.update({
      where: { id },
      data: {
        article_number: dto.article_number ?? existing.article_number,
        article_name: dto.article_name ?? existing.article_name,
        article_description:
          dto.article_description ?? existing.article_description,
        sort_order: dto.sort_order ?? existing.sort_order,
      },
    });

    await this.logActivity(
      user.id,
      `Updated CBL ${article.article_number}`,
      ipAddress,
    );
    await this.syncToCblSection();

    return {
      success: true,
      data: article,
      message: 'Article updated successfully.',
    };
  }

  async archiveArticle(id: string, user: CblUser, ipAddress: string) {
    const existing = await this.prisma.cbl_articles.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`CBL Article with ID ${id} not found.`);
    }
    if (existing.status === 'archived') {
      throw new ConflictException('Article is already archived.');
    }

    const article = await this.prisma.cbl_articles.update({
      where: { id },
      data: { status: 'archived' },
    });

    await this.logActivity(
      user.id,
      `archived_cbl_article: ${existing.article_number}`,
      ipAddress,
    );
    await this.syncToCblSection();

    return {
      success: true,
      data: article,
      message: 'Article archived successfully.',
    };
  }

  async unarchiveArticle(id: string, user: CblUser, ipAddress: string) {
    const existing = await this.prisma.cbl_articles.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`CBL Article with ID ${id} not found.`);
    }
    if (existing.status !== 'archived') {
      throw new ConflictException('Article is not archived.');
    }

    const article = await this.prisma.cbl_articles.update({
      where: { id },
      data: { status: 'active' },
    });

    await this.logActivity(
      user.id,
      `unarchived_cbl_article: ${existing.article_number}`,
      ipAddress,
    );
    await this.syncToCblSection();

    return {
      success: true,
      data: article,
      message: 'Article unarchived successfully.',
    };
  }

  // ── GOVERNANCE DOCUMENT METHODS ───────────────────────────────────────────

  async getGovernance() {
    const document = await this.prisma.cbl_governance_documents.findFirst({
      where: { status: { not: 'archived' } },
      orderBy: { created_at: 'desc' },
    });
    return {
      success: true,
      data: document,
      message: 'Governance document retrieved successfully.',
    };
  }

  async getArchivedGovernance() {
    const documents = await this.prisma.cbl_governance_documents.findMany({
      where: { status: 'archived' },
      orderBy: { updated_at: 'desc' },
    });
    return {
      success: true,
      data: documents,
      meta: {
        page: 1,
        limit: documents.length || 10,
        totalPages: 1,
        totalItems: documents.length,
      },
      message: 'Archived governance documents retrieved successfully.',
    };
  }

  async createGovernance(
    dto: CreateGovernanceDocumentDto,
    file: Express.Multer.File | undefined,
    user: CblUser,
    ipAddress: string,
  ) {
    let fileUrl: string | undefined;
    let fileName: string | undefined;
    let fileSize: number | undefined;

    if (file) {
      if (!file.mimetype.includes('pdf')) {
        throw new BadRequestException('Only PDF files are allowed.');
      }
      const folder = 'about_page/cbl_governance';
      const url = await this.supabase.upload(file, 'governance', folder);
      if (!url) {
        throw new BadRequestException('Failed to upload file to Supabase.');
      }
      fileUrl = url;
      fileName = file.originalname;
      fileSize = file.size;
    }

    const document = await this.prisma.cbl_governance_documents.create({
      data: {
        title: dto.title,
        general_description: dto.general_description,
        file_name: fileName ?? dto.file_name ?? null,
        file_url: fileUrl ?? dto.file_url ?? null,
        file_size: fileSize ?? dto.file_size ?? null,
        uploaded_by: user.name || user.email || 'Admin',
        status: 'active',
      },
    });

    await this.logActivity(
      user.id,
      file
        ? 'Uploaded Governance Document'
        : 'Created Governance Document Info',
      ipAddress,
    );
    await this.syncToCblSection();

    return {
      success: true,
      data: document,
      message: 'Governance document created successfully.',
    };
  }

  async updateGovernance(
    id: string,
    dto: UpdateGovernanceDocumentDto,
    file: Express.Multer.File | undefined,
    user: CblUser,
    ipAddress: string,
  ) {
    const existing = await this.prisma.cbl_governance_documents.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(
        `Governance document with ID ${id} not found.`,
      );
    }

    let fileUrl = existing.file_url;
    let fileName = existing.file_name;
    let fileSize = existing.file_size;
    let uploadedBy = existing.uploaded_by;

    if (dto.removeFile === true || dto.removeFile === 'true') {
      fileUrl = null;
      fileName = null;
      fileSize = null;
      uploadedBy = null;
    } else if (file) {
      if (!file.mimetype.includes('pdf')) {
        throw new BadRequestException('Only PDF files are allowed.');
      }
      const folder = 'about_page/cbl_governance';
      const url = await this.supabase.upload(file, 'governance', folder);
      if (!url) {
        throw new BadRequestException('Failed to upload file to Supabase.');
      }
      fileUrl = url;
      fileName = file.originalname;
      fileSize = file.size;
      uploadedBy = user.name || user.email || 'Admin';
    }

    const document = await this.prisma.cbl_governance_documents.update({
      where: { id },
      data: {
        title: dto.title ?? existing.title,
        general_description:
          dto.general_description ?? existing.general_description,
        file_name: fileName,
        file_url: fileUrl,
        file_size: fileSize,
        uploaded_by: uploadedBy,
      },
    });

    await this.logActivity(
      user.id,
      file ? 'Uploaded Governance Document' : 'Updated Governance Document',
      ipAddress,
    );
    await this.syncToCblSection();

    return {
      success: true,
      data: document,
      message: 'Governance document updated successfully.',
    };
  }

  async archiveGovernance(id: string, user: CblUser, ipAddress: string) {
    const existing = await this.prisma.cbl_governance_documents.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(
        `Governance document with ID ${id} not found.`,
      );
    }
    if (existing.status === 'archived') {
      throw new ConflictException('Governance document is already archived.');
    }

    const document = await this.prisma.cbl_governance_documents.update({
      where: { id },
      data: { status: 'archived' },
    });

    await this.logActivity(
      user.id,
      `archived_cbl_governance_document: ${existing.title}`,
      ipAddress,
    );
    await this.syncToCblSection();

    return {
      success: true,
      data: document,
      message: 'Governance document archived successfully.',
    };
  }

  async unarchiveGovernance(id: string, user: CblUser, ipAddress: string) {
    const existing = await this.prisma.cbl_governance_documents.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(
        `Governance document with ID ${id} not found.`,
      );
    }
    if (existing.status !== 'archived') {
      throw new ConflictException('Governance document is not archived.');
    }

    const document = await this.prisma.cbl_governance_documents.update({
      where: { id },
      data: { status: 'active' },
    });

    await this.logActivity(
      user.id,
      `unarchived_cbl_governance_document: ${existing.title}`,
      ipAddress,
    );
    await this.syncToCblSection();

    return {
      success: true,
      data: document,
      message: 'Governance document unarchived successfully.',
    };
  }

  // ── HELPER METHODS ────────────────────────────────────────────────────────

  private async logActivity(userId: bigint, action: string, ipAddress: string) {
    try {
      await this.prisma.user_activities.create({
        data: {
          user_id: BigInt(userId),
          action,
          ip_address: ipAddress,
        },
      });
    } catch (err) {
      console.error('Failed to log user activity:', err);
    }
  }

  async publish(userId: bigint, ipAddress: string) {
    const data = await this.syncToCblSection({ userId, ipAddress });
    return { success: true, data };
  }

  private syncToCblSection(publish?: { userId: bigint; ipAddress: string }) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize snapshot rebuilds even when the first section has yet to be created.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('cbl_information'))`;
      const section = await this.buildSection(tx, Boolean(publish));
      if (publish) {
        await tx.user_activities.create({
          data: {
            user_id: publish.userId,
            action: 'Published Constitution and By-Laws',
            ip_address: publish.ipAddress,
          },
        });
      }
      return section;
    });
  }

  private async buildSection(tx: Prisma.TransactionClient, publish: boolean) {
    // Exclude archived articles from the sync
    const articleRecords = await tx.cbl_articles.findMany({
      where: { status: { not: 'archived' } },
      orderBy: { sort_order: 'asc' },
    });

    const govDoc = await tx.cbl_governance_documents.findFirst({
      where: { status: { not: 'archived' } },
      orderBy: { created_at: 'desc' },
    });

    const section = await tx.about_page_sections.findUnique({
      where: { section_key: 'cbl_information' },
    });

    let currentContent: Record<string, unknown> = {};
    if (section && section.content) {
      try {
        const parsed: unknown = JSON.parse(section.content);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          currentContent = { ...parsed };
        }
      } catch {
        currentContent = {};
      }
    }

    const parseSections = (desc: string): string[] => {
      if (!desc) return [];
      // If it contains paragraphs or HTML tags, parse them
      if (desc.includes('<p>')) {
        return desc
          .split(/<\/p>/i)
          .map((p) => p.replace(/<[^>]*>/g, '').trim())
          .filter((p) => p.length > 0);
      }
      // Otherwise split by newlines
      return desc
        .split('\n')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
    };

    const sanitizedGovTitle =
      govDoc?.title && govDoc.title.trim().toLowerCase() !== 'csa'
        ? govDoc.title
        : null;
    const sanitizedCurrentTitle =
      typeof currentContent.title === 'string' &&
      currentContent.title.trim().toLowerCase() !== 'csa'
        ? currentContent.title
        : null;

    const legacyOnly =
      !govDoc && (await tx.cbl_governance_documents.count()) === 0;
    const updatedContent = {
      ...currentContent,
      title:
        sanitizedGovTitle ||
        sanitizedCurrentTitle ||
        'Constitution and By-Laws',
      introduction:
        (legacyOnly && typeof currentContent.introduction === 'string'
          ? currentContent.introduction
          : govDoc?.general_description) ?? '',
      pdfUrl:
        (legacyOnly && typeof currentContent.pdfUrl === 'string'
          ? currentContent.pdfUrl
          : govDoc?.file_url) ?? '',
      articles: articleRecords.map((art) => ({
        id: art.id,
        articleNumber: art.article_number,
        title: art.article_name,
        sections: parseSections(art.article_description),
      })),
    };

    const publication = publish
      ? { status: 'published', published_at: new Date() }
      : {};
    return tx.about_page_sections.upsert({
      where: { section_key: 'cbl_information' },
      create: {
        section_key: 'cbl_information',
        title: 'Constitution and By-Laws',
        content: JSON.stringify(updatedContent),
        status: 'draft',
        ...publication,
      },
      update: {
        ...publication,
        title: 'Constitution and By-Laws',
        content: JSON.stringify(updatedContent),
      },
    });
  }
}
