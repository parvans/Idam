import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { signHearthToken } from '../common/jwt';
import { DataStoreService } from '../storage/data-store.service';
import { AuthGuard, type AuthenticatedRequest } from './auth.guard';

const MagicLinkSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(60).optional(),
});

@Controller('api/auth')
export class AuthController {
  constructor(@Inject(DataStoreService) private readonly store: DataStoreService) {}

  @Post('magic-link')
  async magicLink(@Body() body: unknown) {
    const parsed = MagicLinkSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('Valid email address is required');
    }
    const member = await this.store.upsertUser(parsed.data.email, parsed.data.name);
    const token = signHearthToken({
      sub: member.userId,
      email: member.email,
      name: member.name,
      role: member.role,
      workspaceSlug: 'hearth-hq',
    });

    return {
      token,
      user: member,
      workspaceSlug: 'hearth-hq',
    };
  }

  @Post('demo')
  async demoLogin() {
    const token = signHearthToken({
      sub: 'local-user',
      email: 'alex@hearth.studio',
      name: 'Alex Morgan',
      role: 'OWNER',
      workspaceSlug: 'hearth-hq',
    });

    return {
      token,
      user: {
        userId: 'local-user',
        email: 'alex@hearth.studio',
        name: 'Alex Morgan',
        title: 'Product Engineer',
        avatarColor: '#e0643b',
        role: 'OWNER',
      },
      workspaceSlug: 'hearth-hq',
    };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@Req() req: AuthenticatedRequest) {
    return { user: req.user };
  }
}
