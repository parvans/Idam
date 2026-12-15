import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '@hearth/shared';
import { verifyHearthToken, type HearthJwtPayload } from '../common/jwt';
import { ALLOW_GUEST_ROOM_KEY, ROLES_KEY } from './roles.decorator';

export interface AuthenticatedRequest {
  headers: Record<string, string | string[] | undefined>;
  params: Record<string, string | undefined>;
  user?: HearthJwtPayload;
}

@Injectable()
export class AuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing Bearer authorization token');
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const payload = verifyHearthToken(token);
    if (!payload) {
      throw new UnauthorizedException('Invalid or expired Hearth session token');
    }
    req.user = payload;
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = req.user;
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    const allowGuestRoom = this.reflector.getAllAndOverride<boolean>(
      ALLOW_GUEST_ROOM_KEY,
      [context.getHandler(), context.getClass()]
    );

    // Strict Guest isolation (PRD §3): Guests can only enter their single authorized room
    if (user.role === 'GUEST') {
      if (!allowGuestRoom) {
        throw new ForbiddenException(
          'External guests cannot roam the floorplan or access team directories'
        );
      }
      const { slug, roomId } = req.params as { slug?: string; roomId?: string };
      if (slug !== user.workspaceSlug || roomId !== user.allowedRoomId) {
        throw new ForbiddenException(
          'Guest invite pass is scoped strictly to its authorized meeting room'
        );
      }
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException(
        `Action requires one of: ${requiredRoles.join(', ')}`
      );
    }

    return true;
  }
}
