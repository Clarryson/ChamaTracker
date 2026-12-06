import type { GroupRole } from '@/types/api.types';

export const ROLE_LABELS: Record<GroupRole, string> = {
  CHAIRPERSON: 'Chairperson',
  TREASURER: 'Treasurer',
  SECRETARY: 'Secretary',
  MEMBER: 'Member',
};

export function isOfficial(role: GroupRole | null | undefined): boolean {
  return (
    role === 'CHAIRPERSON' || role === 'TREASURER' || role === 'SECRETARY'
  );
}

export function isFinancialOfficial(
  role: GroupRole | null | undefined,
): boolean {
  return role === 'CHAIRPERSON' || role === 'TREASURER';
}

export function canManageGroup(role: GroupRole | null | undefined): boolean {
  return role === 'CHAIRPERSON';
}

export function canManageMembers(role: GroupRole | null | undefined): boolean {
  return role === 'CHAIRPERSON';
}

export function canRecordContributions(
  role: GroupRole | null | undefined,
): boolean {
  return role === 'TREASURER' || role === 'CHAIRPERSON';
}

export function canViewAllContributions(
  role: GroupRole | null | undefined,
): boolean {
  return role === 'CHAIRPERSON' || role === 'TREASURER';
}

export function canApproveOrRejectLoans(
  role: GroupRole | null | undefined,
): boolean {
  return role === 'CHAIRPERSON';
}

export function canDisburseLoans(role: GroupRole | null | undefined): boolean {
  return role === 'CHAIRPERSON' || role === 'TREASURER';
}

export function canRecordRepayments(
  role: GroupRole | null | undefined,
): boolean {
  return role === 'TREASURER' || role === 'CHAIRPERSON';
}

export function canManageMeetings(role: GroupRole | null | undefined): boolean {
  return role === 'SECRETARY' || role === 'CHAIRPERSON';
}

export function canManageAnnouncements(
  role: GroupRole | null | undefined,
): boolean {
  return role === 'SECRETARY' || role === 'CHAIRPERSON';
}

export function canViewGroupReports(
  role: GroupRole | null | undefined,
): boolean {
  return role === 'CHAIRPERSON' || role === 'TREASURER';
}
