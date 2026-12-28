import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  HttpCode,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  FileFieldsInterceptor,
  FileInterceptor,
} from '@nestjs/platform-express';
import { PostsService } from './posts.service';
import type { PostActor, PostFiles } from './posts.service';
import { TokenAuthGuard } from '../auth/token-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { GetUser } from '../auth/get-user.decorator';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';

@Controller()
export class PostsController {
  constructor(private postsService: PostsService) {}

  // Landing Page Route (Public)
  @Get('public/posts')
  @HttpCode(HttpStatus.OK)
  indexPublic(@Query('category') category?: string) {
    return this.postsService.indexPublic(category);
  }

  @Get('public/posts/:id')
  showPublic(@Param('id') value: string) {
    if (
      !/^[1-9]\d{0,18}$/.test(value) ||
      BigInt(value) > 9223372036854775807n
    ) {
      throw new NotFoundException('Post not found.');
    }
    return this.postsService.showPublic(BigInt(value));
  }

  // Secure List Route
  @UseGuards(TokenAuthGuard)
  @Get('posts')
  @HttpCode(HttpStatus.OK)
  indexSecure(
    @GetUser() user: PostActor,
    @Query('status') status?: string,
    @Query('category') category?: string,
  ) {
    return this.postsService.index(
      status,
      category,
      user.role === 'admin' ? undefined : user.id,
    );
  }

  // Create Post with File Uploads
  @UseGuards(TokenAuthGuard)
  @Post('posts')
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'featured_image', maxCount: 1 },
      { name: 'proof_of_payment', maxCount: 1 },
      { name: 'supporting_file', maxCount: 1 },
    ]),
  )
  @HttpCode(HttpStatus.CREATED)
  store(
    @Body() createPostDto: CreatePostDto,
    @UploadedFiles()
    files: PostFiles | undefined,
    @GetUser() user: PostActor,
    @Req() req: Request,
  ) {
    return this.postsService.store(
      createPostDto,
      user,
      files,
      req.ip || '127.0.0.1',
    );
  }

  // Update Post
  @UseGuards(TokenAuthGuard)
  @Put('posts/:id')
  @UseInterceptors(FileInterceptor('featured_image'))
  @HttpCode(HttpStatus.OK)
  update(
    @Param('id') id: string,
    @Body() updatePostDto: UpdatePostDto,
    @GetUser() user: PostActor,
    @Req() req: Request,
    @UploadedFile() featuredImage?: Express.Multer.File,
  ) {
    return this.postsService.update(
      BigInt(id),
      updatePostDto,
      user,
      req.ip || '127.0.0.1',
      featuredImage,
    );
  }

  // Delete Post
  @UseGuards(TokenAuthGuard)
  @Delete('posts/:id')
  @HttpCode(HttpStatus.OK)
  destroy(
    @Param('id') id: string,
    @GetUser() user: PostActor,
    @Req() req: Request,
  ) {
    return this.postsService.destroy(BigInt(id), user, req.ip || '127.0.0.1');
  }

  // Admin Approve Post
  @UseGuards(TokenAuthGuard, RolesGuard)
  @Roles('admin')
  @Post('posts/:id/approve')
  @HttpCode(HttpStatus.OK)
  approve(
    @Param('id') id: string,
    @Body('reviewVersion') version: string | undefined,
    @GetUser() adminUser: PostActor,
    @Req() req: Request,
  ) {
    return this.postsService.approve(
      BigInt(id),
      adminUser,
      req.ip || '127.0.0.1',
      version,
    );
  }

  @UseGuards(TokenAuthGuard, RolesGuard)
  @Roles('admin')
  @Post('posts/:id/publish')
  @HttpCode(HttpStatus.OK)
  publish(
    @Param('id') id: string,
    @GetUser() adminUser: PostActor,
    @Req() req: Request,
  ) {
    return this.postsService.publish(
      BigInt(id),
      adminUser,
      req.ip || '127.0.0.1',
    );
  }

  // Admin Reject Post
  @UseGuards(TokenAuthGuard, RolesGuard)
  @Roles('admin')
  @Post('posts/:id/reject')
  @HttpCode(HttpStatus.OK)
  reject(
    @Param('id') id: string,
    @Body('reviewVersion') version: string | undefined,
    @Body('feedback') feedback: unknown,
    @GetUser() adminUser: PostActor,
    @Req() req: Request,
  ) {
    return this.postsService.reject(
      BigInt(id),
      feedback,
      adminUser,
      req.ip || '127.0.0.1',
      version,
    );
  }
}
