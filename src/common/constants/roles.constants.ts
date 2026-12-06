/**
 * Canonical Chama Africa group-scoped and platform-scoped role keys
 * matching Prisma's `GroupRoleCode` and `PlatformRoleCode` enums.
 */
export const ChamaRole = {
  GROUP_ADMIN: 'GROUP_ADMIN',
  CHAIRPERSON: 'CHAIRPERSON',
  TREASURER: 'TREASURER',
  SECRETARY: 'SECRETARY',
  LOAN_OFFICER: 'LOAN_OFFICER',
  MEMBER: 'MEMBER',
} as const;

export type ChamaRoleType = (typeof ChamaRole)[keyof typeof ChamaRole];

export const PlatformRole = {
  PLATFORM_SUPER_ADMIN: 'PLATFORM_SUPER_ADMIN',
  PLATFORM_ADMIN: 'PLATFORM_ADMIN',
  PLATFORM_SUPPORT: 'PLATFORM_SUPPORT',
  PLATFORM_AUDITOR: 'PLATFORM_AUDITOR',
} as const;

export type PlatformRoleType = (typeof PlatformRole)[keyof typeof PlatformRole];
