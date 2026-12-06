import { SetMetadata } from '@nestjs/common';
import type { PermissionKeyType } from '../constants/permissions.constants.js';

export const PERMISSIONS_KEY = 'permissions';

/** Attaches required permission keys metadata to a controller or route handler. */
export const RequirePermissions = (...permissions: PermissionKeyType[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
