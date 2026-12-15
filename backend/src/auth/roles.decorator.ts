import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@idam/shared';

export const ROLES_KEY = 'idam_roles';
export const ALLOW_GUEST_ROOM_KEY = 'idam_allow_guest_room';

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
export const AllowGuestInRoom = () => SetMetadata(ALLOW_GUEST_ROOM_KEY, true);
