import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@hearth/shared';

export const ROLES_KEY = 'hearth_roles';
export const ALLOW_GUEST_ROOM_KEY = 'hearth_allow_guest_room';

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
export const AllowGuestInRoom = () => SetMetadata(ALLOW_GUEST_ROOM_KEY, true);
