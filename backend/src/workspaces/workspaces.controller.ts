import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Put,
  UseGuards,
} from '@nestjs/common';
import { FloorplanLayoutSchema } from '@hearth/shared';
import { z } from 'zod';
import { AuthGuard, RolesGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { DataStoreService } from '../storage/data-store.service';

const UpdateRoleSchema = z.object({
  role: z.enum(['OWNER', 'MEMBER']),
});

@Controller('api/workspaces')
@UseGuards(AuthGuard, RolesGuard)
export class WorkspacesController {
  constructor(@Inject(DataStoreService) private readonly store: DataStoreService) {}

  @Get(':slug')
  @Roles('OWNER', 'MEMBER')
  async getWorkspace(@Param('slug') slug: string) {
    return this.store.getWorkspaceSnapshot(slug);
  }

  @Put(':slug/layout')
  @Roles('OWNER')
  async updateLayout(@Param('slug') slug: string, @Body() body: unknown) {
    const parsed = FloorplanLayoutSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Invalid floorplan layout payload',
        issues: parsed.error.issues,
      });
    }
    const layout = await this.store.updateLayout(slug, parsed.data);
    return { layout };
  }

  @Patch(':slug/members/:userId/role')
  @Roles('OWNER')
  async updateRole(
    @Param('slug') slug: string,
    @Param('userId') userId: string,
    @Body() body: unknown
  ) {
    const parsed = UpdateRoleSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('Role must be OWNER or MEMBER');
    }
    const updated = await this.store.updateMemberRole(slug, userId, parsed.data.role);
    if (!updated) {
      throw new NotFoundException('Workspace member not found');
    }
    return { member: updated };
  }
}
