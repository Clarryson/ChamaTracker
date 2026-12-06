import { Injectable, NotFoundException } from '@nestjs/common';
import {
  normalizePagination,
  type PaginatedMetaDto,
  type PaginationQueryDto,
} from '../../common/index.js';
import {
  AttendanceStatus,
  MeetingStatus,
  NotificationType,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { GroupAccessService } from '../roles/group-access.service.js';
import type {
  CreateMeetingDto,
  RecordAttendanceDto,
  RecordMinutesDto,
  UpdateMeetingDto,
} from './dto/meetings.dto.js';

@Injectable()
export class MeetingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
    private readonly auditLogs: AuditLogsService,
    private readonly notifications: NotificationsService,
  ) {}

  private serializeMeeting(m: {
    id: string;
    groupId: string;
    title: string;
    description: string | null;
    meetingDate: Date;
    location: string | null;
    status: MeetingStatus;
    minutes: string | null;
    createdAt: Date;
    createdBy?: { id: string; fullName: string };
    attendances?: Array<{ status: AttendanceStatus }>;
  }) {
    const attendanceSummary = m.attendances
      ? {
          present: m.attendances.filter(
            (a) => a.status === AttendanceStatus.PRESENT,
          ).length,
          absent: m.attendances.filter(
            (a) => a.status === AttendanceStatus.ABSENT,
          ).length,
          excused: m.attendances.filter(
            (a) => a.status === AttendanceStatus.EXCUSED,
          ).length,
        }
      : undefined;

    return {
      id: m.id,
      groupId: m.groupId,
      title: m.title,
      description: m.description,
      meetingDate: m.meetingDate.toISOString(),
      location: m.location,
      status: m.status,
      minutes: m.minutes,
      ...(attendanceSummary ? { attendanceSummary } : {}),
      ...(m.createdBy
        ? {
            createdBy: {
              id: m.createdBy.id,
              fullName: m.createdBy.fullName,
            },
          }
        : {}),
      createdAt: m.createdAt.toISOString(),
    };
  }

  async createMeeting(
    actorUserId: string,
    groupId: string,
    dto: CreateMeetingDto,
  ) {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'SECRETARY',
      'CHAIRPERSON',
    ]);

    const meeting = await this.prisma.meeting.create({
      data: {
        groupId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        meetingDate: new Date(dto.meetingDate),
        location: dto.location?.trim() || null,
        status: MeetingStatus.SCHEDULED,
        createdById: actorUserId,
      },
      include: {
        createdBy: { select: { id: true, fullName: true } },
        attendances: { select: { status: true } },
      },
    });

    await this.notifications.notifyGroupMembers({
      groupId,
      title: `New Meeting: ${meeting.title}`,
      message: `Scheduled for ${meeting.meetingDate.toISOString().slice(0, 10)}${meeting.location ? ` at ${meeting.location}` : ''}.`,
      type: NotificationType.MEETING,
      excludeUserId: actorUserId,
    });

    await this.auditLogs.log({
      groupId,
      userId: actorUserId,
      action: 'MEETING_CREATED',
      entityType: 'Meeting',
      entityId: meeting.id,
      category: 'MEETING',
      description: `Scheduled meeting "${meeting.title}"`,
    });

    return this.serializeMeeting(meeting);
  }

  async listMeetings(
    actorUserId: string,
    groupId: string,
    query: PaginationQueryDto & { status?: MeetingStatus },
  ): Promise<{ data: unknown[]; meta: PaginatedMetaDto }> {
    await this.groupAccess.requireMembership(actorUserId, groupId);
    const { page, limit, skip } = normalizePagination(query);

    const where = {
      groupId,
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.meeting.findMany({
        where,
        include: {
          createdBy: { select: { id: true, fullName: true } },
          attendances: { select: { status: true } },
        },
        orderBy: { meetingDate: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.meeting.count({ where }),
    ]);

    return {
      data: items.map((m) => this.serializeMeeting(m)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getMeetingById(actorUserId: string, id: string) {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, fullName: true } },
        attendances: { select: { status: true } },
      },
    });

    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    await this.groupAccess.requireMembership(actorUserId, meeting.groupId);
    return this.serializeMeeting(meeting);
  }

  async updateMeeting(
    actorUserId: string,
    id: string,
    dto: UpdateMeetingDto,
  ) {
    const existing = await this.prisma.meeting.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Meeting not found');
    }

    await this.groupAccess.requireRoles(actorUserId, existing.groupId, [
      'SECRETARY',
      'CHAIRPERSON',
    ]);

    const updated = await this.prisma.meeting.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description.trim() || null }
          : {}),
        ...(dto.meetingDate !== undefined
          ? { meetingDate: new Date(dto.meetingDate) }
          : {}),
        ...(dto.location !== undefined
          ? { location: dto.location.trim() || null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      include: {
        createdBy: { select: { id: true, fullName: true } },
        attendances: { select: { status: true } },
      },
    });

    await this.auditLogs.log({
      groupId: existing.groupId,
      userId: actorUserId,
      action: 'MEETING_UPDATED',
      entityType: 'Meeting',
      entityId: id,
      category: 'MEETING',
      description: `Updated meeting "${updated.title}"`,
    });

    return this.serializeMeeting(updated);
  }

  async cancelMeeting(actorUserId: string, id: string): Promise<void> {
    const existing = await this.prisma.meeting.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Meeting not found');
    }

    await this.groupAccess.requireRoles(actorUserId, existing.groupId, [
      'SECRETARY',
      'CHAIRPERSON',
    ]);

    await this.prisma.meeting.update({
      where: { id },
      data: { status: MeetingStatus.CANCELLED },
    });

    await this.auditLogs.log({
      groupId: existing.groupId,
      userId: actorUserId,
      action: 'MEETING_CANCELLED',
      entityType: 'Meeting',
      entityId: id,
      category: 'MEETING',
      description: `Cancelled meeting "${existing.title}"`,
    });
  }

  async recordAttendance(
    actorUserId: string,
    meetingId: string,
    dto: RecordAttendanceDto,
  ) {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id: meetingId },
    });
    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    await this.groupAccess.requireRoles(actorUserId, meeting.groupId, [
      'SECRETARY',
      'CHAIRPERSON',
    ]);

    await this.prisma.$transaction(
      dto.records.map((rec) =>
        this.prisma.attendance.upsert({
          where: {
            meetingId_memberId: {
              meetingId,
              memberId: rec.memberId,
            },
          },
          create: {
            meetingId,
            memberId: rec.memberId,
            status: rec.status,
          },
          update: {
            status: rec.status,
            recordedAt: new Date(),
          },
        }),
      ),
    );

    await this.auditLogs.log({
      groupId: meeting.groupId,
      userId: actorUserId,
      action: 'ATTENDANCE_RECORDED',
      entityType: 'Meeting',
      entityId: meetingId,
      category: 'MEETING',
      description: `Recorded attendance for ${dto.records.length} members in "${meeting.title}"`,
    });

    return this.getAttendance(actorUserId, meetingId);
  }

  async getAttendance(actorUserId: string, meetingId: string) {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id: meetingId },
    });
    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    await this.groupAccess.requireMembership(actorUserId, meeting.groupId);

    const records = await this.prisma.attendance.findMany({
      where: { meetingId },
      include: {
        member: { include: { user: { select: { fullName: true } } } },
      },
      orderBy: { recordedAt: 'asc' },
    });

    return records.map((r) => ({
      id: r.id,
      meetingId: r.meetingId,
      memberId: r.memberId,
      memberName: r.member.user.fullName,
      status: r.status,
      recordedAt: r.recordedAt.toISOString(),
    }));
  }

  async recordMinutes(
    actorUserId: string,
    meetingId: string,
    dto: RecordMinutesDto,
  ) {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id: meetingId },
    });
    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    await this.groupAccess.requireRoles(actorUserId, meeting.groupId, [
      'SECRETARY',
      'CHAIRPERSON',
    ]);

    const updated = await this.prisma.meeting.update({
      where: { id: meetingId },
      data: {
        minutes: dto.minutes.trim(),
        status:
          meeting.status === MeetingStatus.SCHEDULED ||
          meeting.status === MeetingStatus.IN_PROGRESS
            ? MeetingStatus.COMPLETED
            : meeting.status,
      },
      include: {
        createdBy: { select: { id: true, fullName: true } },
        attendances: { select: { status: true } },
      },
    });

    await this.auditLogs.log({
      groupId: meeting.groupId,
      userId: actorUserId,
      action: 'MEETING_MINUTES_RECORDED',
      entityType: 'Meeting',
      entityId: meetingId,
      category: 'MEETING',
      description: `Recorded minutes for "${meeting.title}"`,
    });

    return this.serializeMeeting(updated);
  }
}
