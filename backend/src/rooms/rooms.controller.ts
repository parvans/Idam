import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, RolesGuard } from '../auth/auth.guard';
import { AllowGuestInRoom } from '../auth/roles.decorator';
import { DataStoreService } from '../storage/data-store.service';

const UpdateRoomArtifactsSchema = z.object({
  scratchpad: z.string().optional(),
  pinnedLinks: z
    .array(
      z.object({
        id: z.string(),
        title: z.string().min(1),
        url: z.string().url(),
        addedBy: z.string(),
        createdAt: z.string(),
      })
    )
    .optional(),
});

@Controller('api/workspaces/:slug/rooms')
@UseGuards(AuthGuard, RolesGuard)
export class RoomsController {
  constructor(@Inject(DataStoreService) private readonly store: DataStoreService) {}

  @Get(':roomId')
  @AllowGuestInRoom()
  async getRoom(
    @Param('slug') slug: string,
    @Param('roomId') roomId: string
  ) {
    const artifact = await this.store.getRoomArtifact(slug, roomId);
    return { artifact };
  }

  @Put(':roomId/artifacts')
  @AllowGuestInRoom()
  async updateArtifacts(
    @Param('slug') slug: string,
    @Param('roomId') roomId: string,
    @Body() body: unknown
  ) {
    const parsed = UpdateRoomArtifactsSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('Invalid room artifact update payload');
    }
    const artifact = await this.store.updateRoomArtifact(slug, roomId, parsed.data);
    return { artifact };
  }
}
