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
import { signHearthToken } from '../common/jwt';
import { DataStoreService } from '../storage/data-store.service';

const CreateInviteSchema = z.object({
  roomId: z.string().min(1),
});

const ExchangeInviteSchema = z.object({
  guestName: z.string().min(1).max(40),
});

@Controller('api')
export class InvitesController {
  constructor(@Inject(DataStoreService) private readonly store: DataStoreService) {}

  @Post('workspaces/:slug/invites')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('OWNER', 'MEMBER')
  async createInvite(
    @Param('slug') slug: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: unknown
  ) {
    const parsed = CreateInviteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('roomId is required');
    }
    const invite = await this.store.createGuestInvite(
      slug,
      parsed.data.roomId,
      req.user!.sub
    );
    return { invite };
  }

  @Get('invites/:token')
  async lookupInvite(@Param('token') token: string) {
    const invite = await this.store.getGuestInvite(token);
    if (!invite) {
      throw new NotFoundException('Invite token not found or expired');
    }
    return { invite };
  }

  @Post('invites/:token/exchange')
  async exchangeGuestToken(@Param('token') token: string, @Body() body: unknown) {
    const parsed = ExchangeInviteSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('guestName is required');
    }
    const invite = await this.store.getGuestInvite(token);
    if (!invite) {
      throw new NotFoundException('Invite token not found or expired');
    }

    const guestToken = signHearthToken(
      {
        sub: `guest-${Date.now()}`,
        name: parsed.data.guestName.trim(),
        role: 'GUEST',
        workspaceSlug: invite.workspaceSlug,
        allowedRoomId: invite.roomId,
      },
      60 * 60 * 8 // 8-hour guest pass
    );

    return {
      token: guestToken,
      invite,
    };
  }
}
