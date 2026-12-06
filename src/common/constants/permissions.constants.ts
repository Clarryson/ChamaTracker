/**
 * Reusable permission definitions for Chama Africa (Chamify Africa).
 * Scope distinguishes group-scoped Chama permissions from platform-wide administrative permissions.
 */
export const PermissionScope = {
  PLATFORM: 'PLATFORM',
  GROUP: 'GROUP',
} as const;

export type PermissionScopeType =
  (typeof PermissionScope)[keyof typeof PermissionScope];

export const PermissionKey = {
  // Group & Membership Management
  GROUP_READ: 'group:read',
  GROUP_UPDATE: 'group:update',
  GROUP_MANAGE: 'group:manage',
  MEMBERSHIPS_READ: 'memberships:read',
  MEMBERSHIPS_INVITE: 'memberships:invite',
  MEMBERSHIPS_APPROVE: 'memberships:approve',
  MEMBERSHIPS_MANAGE: 'memberships:manage',
  ROLES_READ: 'roles:read',
  ROLES_ASSIGN: 'roles:assign',
  ROLES_MANAGE: 'roles:manage',

  // Treasury, Contributions, Savings & Accounting
  CONTRIBUTIONS_READ: 'contributions:read',
  CONTRIBUTIONS_RECORD: 'contributions:record',
  SAVINGS_READ: 'savings:read',
  SAVINGS_RECORD: 'savings:record',
  ACCOUNTS_READ: 'accounts:read',
  ACCOUNTS_MANAGE: 'accounts:manage',
  ACCOUNTING_READ: 'accounting:read',
  ACCOUNTING_RECORD: 'accounting:record',
  PAYMENTS_READ: 'payments:read',
  PAYMENTS_RECONCILE: 'payments:reconcile',
  FINES_READ: 'fines:read',
  FINES_RECORD: 'fines:record',

  // Credit, Merry-Go-Round, Welfare, Investments & Fundraising
  LOANS_APPLY: 'loans:apply',
  LOANS_READ: 'loans:read',
  LOANS_REVIEW: 'loans:review',
  LOANS_APPROVE: 'loans:approve',
  LOANS_DISBURSE: 'loans:disburse',
  TABLE_BANKING_READ: 'table_banking:read',
  TABLE_BANKING_MANAGE: 'table_banking:manage',
  MERRY_GO_ROUND_READ: 'merry_go_round:read',
  MERRY_GO_ROUND_MANAGE: 'merry_go_round:manage',
  WELFARE_READ: 'welfare:read',
  WELFARE_MANAGE: 'welfare:manage',
  INVESTMENTS_READ: 'investments:read',
  INVESTMENTS_MANAGE: 'investments:manage',
  FUNDRAISING_READ: 'fundraising:read',
  FUNDRAISING_MANAGE: 'fundraising:manage',

  // Governance, Meetings, Notifications, Reporting & Audit
  MEETINGS_READ: 'meetings:read',
  MEETINGS_MANAGE: 'meetings:manage',
  GOVERNANCE_READ: 'governance:read',
  GOVERNANCE_APPROVE: 'governance:approve',
  GOVERNANCE_MANAGE: 'governance:manage',
  NOTIFICATIONS_SEND: 'notifications:send',
  REPORTS_READ: 'reports:read',
  ANALYTICS_READ: 'analytics:read',
  AUDIT_LOGS_READ: 'audit_logs:read',

  // Platform-Wide Administration (strictly isolated from GROUP scope)
  PLATFORM_USERS_READ: 'platform:users:read',
  PLATFORM_USERS_MANAGE: 'platform:users:manage',
  PLATFORM_GROUPS_READ: 'platform:groups:read',
  PLATFORM_GROUPS_MANAGE: 'platform:groups:manage',
  PLATFORM_AUDIT_LOGS_READ: 'platform:audit_logs:read',
} as const;

export type PermissionKeyType =
  (typeof PermissionKey)[keyof typeof PermissionKey];

export interface PermissionDefinition {
  key: PermissionKeyType;
  resource: string;
  action: string;
  scope: PermissionScopeType;
  description: string;
}

function def(
  key: PermissionKeyType,
  resource: string,
  action: string,
  scope: PermissionScopeType,
  description: string,
): PermissionDefinition {
  return { key, resource, action, scope, description };
}

export const PERMISSION_DEFINITIONS: readonly PermissionDefinition[] = [
  def(PermissionKey.GROUP_READ, 'group', 'read', PermissionScope.GROUP, 'View group profile and settings'),
  def(PermissionKey.GROUP_UPDATE, 'group', 'update', PermissionScope.GROUP, 'Update group profile details'),
  def(PermissionKey.GROUP_MANAGE, 'group', 'manage', PermissionScope.GROUP, 'Full group lifecycle and settings management'),
  def(PermissionKey.MEMBERSHIPS_READ, 'memberships', 'read', PermissionScope.GROUP, 'View group member roster'),
  def(PermissionKey.MEMBERSHIPS_INVITE, 'memberships', 'invite', PermissionScope.GROUP, 'Invite new members into the group'),
  def(PermissionKey.MEMBERSHIPS_APPROVE, 'memberships', 'approve', PermissionScope.GROUP, 'Approve or reject membership requests'),
  def(PermissionKey.MEMBERSHIPS_MANAGE, 'memberships', 'manage', PermissionScope.GROUP, 'Suspend, exit, or remove group memberships'),
  def(PermissionKey.ROLES_READ, 'roles', 'read', PermissionScope.GROUP, 'View roles and permissions inside the group'),
  def(PermissionKey.ROLES_ASSIGN, 'roles', 'assign', PermissionScope.GROUP, 'Assign or revoke group roles for members'),
  def(PermissionKey.ROLES_MANAGE, 'roles', 'manage', PermissionScope.GROUP, 'Create or edit custom group roles'),

  def(PermissionKey.CONTRIBUTIONS_READ, 'contributions', 'read', PermissionScope.GROUP, 'View contribution records and schedules'),
  def(PermissionKey.CONTRIBUTIONS_RECORD, 'contributions', 'record', PermissionScope.GROUP, 'Record member contributions'),
  def(PermissionKey.SAVINGS_READ, 'savings', 'read', PermissionScope.GROUP, 'View member savings balances and statements'),
  def(PermissionKey.SAVINGS_RECORD, 'savings', 'record', PermissionScope.GROUP, 'Record savings deposits and adjustments'),
  def(PermissionKey.ACCOUNTS_READ, 'accounts', 'read', PermissionScope.GROUP, 'View group bank/mobile money accounts'),
  def(PermissionKey.ACCOUNTS_MANAGE, 'accounts', 'manage', PermissionScope.GROUP, 'Manage group accounts and signatories'),
  def(PermissionKey.ACCOUNTING_READ, 'accounting', 'read', PermissionScope.GROUP, 'View double-entry ledger and trial balances'),
  def(PermissionKey.ACCOUNTING_RECORD, 'accounting', 'record', PermissionScope.GROUP, 'Post ledger journal entries'),
  def(PermissionKey.PAYMENTS_READ, 'payments', 'read', PermissionScope.GROUP, 'View payment transactions'),
  def(PermissionKey.PAYMENTS_RECONCILE, 'payments', 'reconcile', PermissionScope.GROUP, 'Reconcile incoming/outgoing payments'),
  def(PermissionKey.FINES_READ, 'fines', 'read', PermissionScope.GROUP, 'View fines and penalties'),
  def(PermissionKey.FINES_RECORD, 'fines', 'record', PermissionScope.GROUP, 'Assess and record fine settlements'),

  def(PermissionKey.LOANS_APPLY, 'loans', 'apply', PermissionScope.GROUP, 'Submit a loan application in the group'),
  def(PermissionKey.LOANS_READ, 'loans', 'read', PermissionScope.GROUP, 'View loan records and repayment schedules'),
  def(PermissionKey.LOANS_REVIEW, 'loans', 'review', PermissionScope.GROUP, 'Perform loan underwriting and risk review'),
  def(PermissionKey.LOANS_APPROVE, 'loans', 'approve', PermissionScope.GROUP, 'Approve or reject reviewed loan requests'),
  def(PermissionKey.LOANS_DISBURSE, 'loans', 'disburse', PermissionScope.GROUP, 'Disburse approved loans and record repayments'),
  def(PermissionKey.TABLE_BANKING_READ, 'table_banking', 'read', PermissionScope.GROUP, 'View table banking session sheets'),
  def(PermissionKey.TABLE_BANKING_MANAGE, 'table_banking', 'manage', PermissionScope.GROUP, 'Run table banking session calculations'),
  def(PermissionKey.MERRY_GO_ROUND_READ, 'merry_go_round', 'read', PermissionScope.GROUP, 'View merry-go-round rotation schedule'),
  def(PermissionKey.MERRY_GO_ROUND_MANAGE, 'merry_go_round', 'manage', PermissionScope.GROUP, 'Configure merry-go-round cycles and payouts'),
  def(PermissionKey.WELFARE_READ, 'welfare', 'read', PermissionScope.GROUP, 'View welfare fund claims and balances'),
  def(PermissionKey.WELFARE_MANAGE, 'welfare', 'manage', PermissionScope.GROUP, 'Manage welfare disbursements'),
  def(PermissionKey.INVESTMENTS_READ, 'investments', 'read', PermissionScope.GROUP, 'View group investment portfolios'),
  def(PermissionKey.INVESTMENTS_MANAGE, 'investments', 'manage', PermissionScope.GROUP, 'Manage group investment entries'),
  def(PermissionKey.FUNDRAISING_READ, 'fundraising', 'read', PermissionScope.GROUP, 'View group fundraising campaigns'),
  def(PermissionKey.FUNDRAISING_MANAGE, 'fundraising', 'manage', PermissionScope.GROUP, 'Manage group fundraising campaigns'),

  def(PermissionKey.MEETINGS_READ, 'meetings', 'read', PermissionScope.GROUP, 'View group meeting schedules and minutes'),
  def(PermissionKey.MEETINGS_MANAGE, 'meetings', 'manage', PermissionScope.GROUP, 'Schedule meetings and record minutes/attendance'),
  def(PermissionKey.GOVERNANCE_READ, 'governance', 'read', PermissionScope.GROUP, 'View constitution, resolutions, and votes'),
  def(PermissionKey.GOVERNANCE_APPROVE, 'governance', 'approve', PermissionScope.GROUP, 'Approve governance resolutions'),
  def(PermissionKey.GOVERNANCE_MANAGE, 'governance', 'manage', PermissionScope.GROUP, 'Manage constitution and governance workflows'),
  def(PermissionKey.NOTIFICATIONS_SEND, 'notifications', 'send', PermissionScope.GROUP, 'Send group reminders and announcements'),
  def(PermissionKey.REPORTS_READ, 'reports', 'read', PermissionScope.GROUP, 'View group financial and operational reports'),
  def(PermissionKey.ANALYTICS_READ, 'analytics', 'read', PermissionScope.GROUP, 'View group analytics dashboards'),
  def(PermissionKey.AUDIT_LOGS_READ, 'audit_logs', 'read', PermissionScope.GROUP, 'View group-scoped audit trail'),

  def(PermissionKey.PLATFORM_USERS_READ, 'platform_users', 'read', PermissionScope.PLATFORM, 'Inspect platform user accounts'),
  def(PermissionKey.PLATFORM_USERS_MANAGE, 'platform_users', 'manage', PermissionScope.PLATFORM, 'Suspend or manage platform user accounts'),
  def(PermissionKey.PLATFORM_GROUPS_READ, 'platform_groups', 'read', PermissionScope.PLATFORM, 'Inspect platform group registry'),
  def(PermissionKey.PLATFORM_GROUPS_MANAGE, 'platform_groups', 'manage', PermissionScope.PLATFORM, 'Suspend or oversee groups at platform level'),
  def(PermissionKey.PLATFORM_AUDIT_LOGS_READ, 'platform_audit_logs', 'read', PermissionScope.PLATFORM, 'Inspect platform-level audit logs'),
] as const;
