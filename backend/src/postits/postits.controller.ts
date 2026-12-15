import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, RolesGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { DataStoreService } from '../storage/data-store.service';

const CreatePostItSchema = z.object({
  deskId: z.string().min(1),
  recipientId: z.string().min(1),
  message: z.string().min(1).max(200),
  color: z.enum(['amber', 'mint', 'sky', 'rose']).default('amber'),
});

@Controller('api/workspaces/:slug/postits')
@UseGuards(AuthGuard, RolesGuard)
@Roles('OWNER', 'MEMBER')
export class PostItsController {
  constructor(@Inject(DataStoreService) private readonly store: DataStoreService) {}

  @Get()
  async list(@Param('slug') slug: string) {
    const postIts = await this.store.listPostIts(slug);
    return { postIts };
  }

  @Post()
  async create(
    @Param('slug') slug: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: unknown
  ) {
    const parsed = CreatePostItSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('Invalid Post-It payload');
    }
    const note = await this.store.createPostIt(slug, {
      ...parsed.data,
      authorId: req.user!.sub,
      authorName: req.user!.name,
    });
    return { postIt: note };
  }

  @Post(':id/read')
  async markRead(@Param('slug') slug: string, @Param('id') id: string) {
    const note = await this.store.markPostItRead(slug, id);
    if (!note) {
      throw new NotFoundException('Post-It note not found');
    }
    return { postIt: note };
  }
}
