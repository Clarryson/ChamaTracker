import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canApproveOrRejectLoans,
  canManageGroup,
  canManageMeetings,
  canManageMembers,
  canRecordContributions,
  canRecordRepayments,
  canViewAllContributions,
  canViewGroupReports,
} from './permissions.ts';

test('Chairperson permissions follow role matrix', () => {
  assert.equal(canManageGroup('CHAIRPERSON'), true);
  assert.equal(canManageMembers('CHAIRPERSON'), true);
  assert.equal(canApproveOrRejectLoans('CHAIRPERSON'), true);
  assert.equal(canViewGroupReports('CHAIRPERSON'), true);
});

test('Treasurer permissions focus on financial recording and reports', () => {
  assert.equal(canManageGroup('TREASURER'), false);
  assert.equal(canManageMembers('TREASURER'), false);
  assert.equal(canApproveOrRejectLoans('TREASURER'), false);
  assert.equal(canRecordContributions('TREASURER'), true);
  assert.equal(canRecordRepayments('TREASURER'), true);
  assert.equal(canViewAllContributions('TREASURER'), true);
  assert.equal(canViewGroupReports('TREASURER'), true);
});

test('Secretary permissions focus on meetings and announcements', () => {
  assert.equal(canManageMeetings('SECRETARY'), true);
  assert.equal(canRecordContributions('SECRETARY'), false);
  assert.equal(canApproveOrRejectLoans('SECRETARY'), false);
  assert.equal(canViewGroupReports('SECRETARY'), false);
});

test('Member permissions are personal-only', () => {
  assert.equal(canManageGroup('MEMBER'), false);
  assert.equal(canManageMembers('MEMBER'), false);
  assert.equal(canRecordContributions('MEMBER'), false);
  assert.equal(canViewAllContributions('MEMBER'), false);
  assert.equal(canApproveOrRejectLoans('MEMBER'), false);
  assert.equal(canRecordRepayments('MEMBER'), false);
  assert.equal(canManageMeetings('MEMBER'), false);
  assert.equal(canViewGroupReports('MEMBER'), false);
});
