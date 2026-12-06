import type { Request } from 'express';
import type { ChamaRoleType } from '../constants/roles.constants.js';

export interface AuthenticatedUser {
  id: string;
  email?: string;
  roles: ChamaRoleType[];
  groupId?: string | null;
  membershipId?: string | null;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  requestId?: string;
}
