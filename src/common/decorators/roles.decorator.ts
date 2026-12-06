import { SetMetadata } from '@nestjs/common';
import type { ChamaRoleType } from '../constants/roles.constants.js';

export const ROLES_KEY = 'roles';

/** Attaches required Chama roles metadata to a controller or route handler. */
export const Roles = (...roles: ChamaRoleType[]) => SetMetadata(ROLES_KEY, roles);
