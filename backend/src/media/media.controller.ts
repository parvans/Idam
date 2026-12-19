import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Inject,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { LiveKitService } from './livekit.service';

const RequestMediaTokenSchema = z.object({
  workspaceSlug: z.string().min(1),
  roomId: z.string().min(1).default('floor'),
});

@Controller('api/media')
@UseGuards(AuthGuard)
export class MediaController {
  constructor(@Inject(LiveKitService) private readonly livekit: LiveKitService) {}

  @Post('token')
  async issueToken(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = RequestMediaTokenSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('workspaceSlug and roomId are required');
    }

    const user = req.user!;
    if (parsed.data.workspaceSlug !== user.workspaceSlug) {
      throw new ForbiddenException('Token workspace mismatch');
    }

    return this.livekit.mintParticipantToken({
      userId: user.sub,
      name: user.name,
      role: user.role,
      workspaceSlug: parsed.data.workspaceSlug,
      roomId: parsed.data.roomId,
      allowedRoomId: user.allowedRoomId,
    });
  }
}
