import {
  ChamaRole,
  type ChamaRoleType,
  PermissionKey,
  type PermissionKeyType,
  PlatformRole,
  type PlatformRoleType,
} from '../../common/index.js';

/**
 * Declarative role-to-permission matrix (single source of truth for seeding & policy checks).
 * Services check permissions via AuthorizationPolicyService instead of hardcoding role conditionals.
 */
export const GROUP_ROLE_PERMISSION_MATRIX: Readonly<
  Record<ChamaRoleType, readonly PermissionKeyType[]>
> = {
  [ChamaRole.GROUP_ADMIN]: [
    PermissionKey.GROUP_READ,
    PermissionKey.GROUP_UPDATE,
    PermissionKey.GROUP_MANAGE,
    PermissionKey.MEMBERSHIPS_READ,
    PermissionKey.MEMBERSHIPS_INVITE,
    PermissionKey.MEMBERSHIPS_APPROVE,
    PermissionKey.MEMBERSHIPS_MANAGE,
    PermissionKey.ROLES_READ,
    PermissionKey.ROLES_ASSIGN,
    PermissionKey.ROLES_MANAGE,
    PermissionKey.GOVERNANCE_READ,
    PermissionKey.GOVERNANCE_MANAGE,
    PermissionKey.NOTIFICATIONS_SEND,
    PermissionKey.REPORTS_READ,
    PermissionKey.ANALYTICS_READ,
    PermissionKey.AUDIT_LOGS_READ,
  ],

  // Chairperson approves governance & reviewed loans within their own group only;
  // does not automatically hold treasury ledger recording or cross-group/platform access.
  [ChamaRole.CHAIRPERSON]: [
    PermissionKey.GROUP_READ,
    PermissionKey.GROUP_UPDATE,
    PermissionKey.MEMBERSHIPS_READ,
    PermissionKey.MEMBERSHIPS_APPROVE,
    PermissionKey.ROLES_READ,
    PermissionKey.CONTRIBUTIONS_READ,
    PermissionKey.SAVINGS_READ,
    PermissionKey.ACCOUNTS_READ,
    PermissionKey.ACCOUNTING_READ,
    PermissionKey.LOANS_READ,
    PermissionKey.LOANS_APPROVE,
    PermissionKey.TABLE_BANKING_READ,
    PermissionKey.MERRY_GO_ROUND_READ,
    PermissionKey.MERRY_GO_ROUND_MANAGE,
    PermissionKey.WELFARE_READ,
    PermissionKey.WELFARE_MANAGE,
    PermissionKey.INVESTMENTS_READ,
    PermissionKey.INVESTMENTS_MANAGE,
    PermissionKey.FUNDRAISING_READ,
    PermissionKey.FUNDRAISING_MANAGE,
    PermissionKey.MEETINGS_READ,
    PermissionKey.MEETINGS_MANAGE,
    PermissionKey.GOVERNANCE_READ,
    PermissionKey.GOVERNANCE_APPROVE,
    PermissionKey.REPORTS_READ,
    PermissionKey.ANALYTICS_READ,
    PermissionKey.AUDIT_LOGS_READ,
  ],

  // Treasurer records contributions, savings, fines, accounting entries, and disburses
  // approved loans — intentionally separated from loan approval (`loans:approve`).
  [ChamaRole.TREASURER]: [
    PermissionKey.GROUP_READ,
    PermissionKey.MEMBERSHIPS_READ,
    PermissionKey.CONTRIBUTIONS_READ,
    PermissionKey.CONTRIBUTIONS_RECORD,
    PermissionKey.SAVINGS_READ,
    PermissionKey.SAVINGS_RECORD,
    PermissionKey.ACCOUNTS_READ,
    PermissionKey.ACCOUNTS_MANAGE,
    PermissionKey.ACCOUNTING_READ,
    PermissionKey.ACCOUNTING_RECORD,
    PermissionKey.PAYMENTS_READ,
    PermissionKey.PAYMENTS_RECONCILE,
    PermissionKey.FINES_READ,
    PermissionKey.FINES_RECORD,
    PermissionKey.LOANS_READ,
    PermissionKey.LOANS_DISBURSE,
    PermissionKey.TABLE_BANKING_READ,
    PermissionKey.MERRY_GO_ROUND_READ,
    PermissionKey.MERRY_GO_ROUND_MANAGE,
    PermissionKey.WELFARE_READ,
    PermissionKey.WELFARE_MANAGE,
    PermissionKey.INVESTMENTS_READ,
    PermissionKey.FUNDRAISING_READ,
    PermissionKey.REPORTS_READ,
    PermissionKey.ANALYTICS_READ,
  ],

  [ChamaRole.SECRETARY]: [
    PermissionKey.GROUP_READ,
    PermissionKey.MEMBERSHIPS_READ,
    PermissionKey.MEMBERSHIPS_INVITE,
    PermissionKey.CONTRIBUTIONS_READ,
    PermissionKey.SAVINGS_READ,
    PermissionKey.MEETINGS_READ,
    PermissionKey.MEETINGS_MANAGE,
    PermissionKey.GOVERNANCE_READ,
    PermissionKey.GOVERNANCE_MANAGE,
    PermissionKey.NOTIFICATIONS_SEND,
    PermissionKey.REPORTS_READ,
  ],

  [ChamaRole.LOAN_OFFICER]: [
    PermissionKey.GROUP_READ,
    PermissionKey.MEMBERSHIPS_READ,
    PermissionKey.CONTRIBUTIONS_READ,
    PermissionKey.SAVINGS_READ,
    PermissionKey.LOANS_READ,
    PermissionKey.LOANS_REVIEW,
    PermissionKey.TABLE_BANKING_READ,
    PermissionKey.TABLE_BANKING_MANAGE,
    PermissionKey.FINES_READ,
    PermissionKey.REPORTS_READ,
  ],

  [ChamaRole.MEMBER]: [
    PermissionKey.GROUP_READ,
    PermissionKey.MEMBERSHIPS_READ,
    PermissionKey.CONTRIBUTIONS_READ,
    PermissionKey.SAVINGS_READ,
    PermissionKey.LOANS_APPLY,
    PermissionKey.LOANS_READ,
    PermissionKey.TABLE_BANKING_READ,
    PermissionKey.MERRY_GO_ROUND_READ,
    PermissionKey.WELFARE_READ,
    PermissionKey.INVESTMENTS_READ,
    PermissionKey.FUNDRAISING_READ,
    PermissionKey.MEETINGS_READ,
    PermissionKey.GOVERNANCE_READ,
    PermissionKey.REPORTS_READ,
  ],
};

export const PLATFORM_ROLE_PERMISSION_MATRIX: Readonly<
  Record<PlatformRoleType, readonly PermissionKeyType[]>
> = {
  [PlatformRole.PLATFORM_SUPER_ADMIN]: [
    PermissionKey.PLATFORM_USERS_READ,
    PermissionKey.PLATFORM_USERS_MANAGE,
    PermissionKey.PLATFORM_GROUPS_READ,
    PermissionKey.PLATFORM_GROUPS_MANAGE,
    PermissionKey.PLATFORM_AUDIT_LOGS_READ,
  ],
  [PlatformRole.PLATFORM_ADMIN]: [
    PermissionKey.PLATFORM_USERS_READ,
    PermissionKey.PLATFORM_USERS_MANAGE,
    PermissionKey.PLATFORM_GROUPS_READ,
    PermissionKey.PLATFORM_GROUPS_MANAGE,
    PermissionKey.PLATFORM_AUDIT_LOGS_READ,
  ],
  [PlatformRole.PLATFORM_SUPPORT]: [
    PermissionKey.PLATFORM_USERS_READ,
    PermissionKey.PLATFORM_GROUPS_READ,
  ],
  [PlatformRole.PLATFORM_AUDITOR]: [
    PermissionKey.PLATFORM_USERS_READ,
    PermissionKey.PLATFORM_GROUPS_READ,
    PermissionKey.PLATFORM_AUDIT_LOGS_READ,
  ],
};

export function getPermissionsForGroupRole(
  role: ChamaRoleType,
): readonly PermissionKeyType[] {
  return GROUP_ROLE_PERMISSION_MATRIX[role];
}

export function getPermissionsForPlatformRole(
  role: PlatformRoleType,
): readonly PermissionKeyType[] {
  return PLATFORM_ROLE_PERMISSION_MATRIX[role];
}
