import { Injectable, NotFoundException } from '@nestjs/common';
import {
  normalizePagination,
  type PaginatedMetaDto,
  type PaginationQueryDto,
} from '../../common/index.js';
import { NotificationType } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { GroupAccessService } from '../roles/group-access.service.js';
import type {
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from './dto/announcements.dto.js';

@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupAccess: GroupAccessService,
    private readonly auditLogs: AuditLogsService,
    private readonly notifications: NotificationsService,
  ) {}

  private serialize(a: {
    id: string;
    groupId: string;
    title: string;
    content: string;
    pinned: boolean;
    createdAt: Date;
    updatedAt: Date;
    createdBy: { id: string; fullName: string };
  }) {
    return {
      id: a.id,
      groupId: a.groupId,
      title: a.title,
      content: a.content,
      pinned: a.pinned,
      createdBy: {
        id: a.createdBy.id,
        fullName: a.createdBy.fullName,
      },
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    };
  }

  async create(
    actorUserId: string,
    groupId: string,
    dto: CreateAnnouncementDto,
  ) {
    await this.groupAccess.requireRoles(actorUserId, groupId, [
      'SECRETARY',
      'CHAIRPERSON',
    ]);

    const announcement = await this.prisma.announcement.create({
      data: {
        groupId,
        title: dto.title.trim(),
        content: dto.content.trim(),
        pinned: dto.pinned ?? false,
        createdById: actorUserId,
      },
      include: {
        createdBy: { select: { id: true, fullName: true } },
      },
    });

    await this.notifications.notifyGroupMembers({
      groupId,
      title: `Announcement: ${announcement.title}`,
      message: announcement.content.slice(0, 180),
      type: NotificationType.ANNOUNCEMENT,
      excludeUserId: actorUserId,
    });

    await this.auditLogs.log({
      groupId,
      userId: actorUserId,
      action: 'ANNOUNCEMENT_CREATED',
      entityType: 'Announcement',
      entityId: announcement.id,
      category: 'GROUP',
      description: `Published announcement "${announcement.title}"`,
    });

    return this.serialize(announcement);
  }

  async list(
    actorUserId: string,
    groupId: string,
    query: PaginationQueryDto,
  ): Promise<{ data: unknown[]; meta: PaginatedMetaDto }> {
    await this.groupAccess.requireMembership(actorUserId, groupId);
    const { page, limit, skip } = normalizePagination(query);

    const where = { groupId };
    const [items, total] = await Promise.all([
      this.prisma.announcement.findMany({
        where,
        include: {
          createdBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.announcement.count({ where }),
    ]);

    return {
      data: items.map((a) => this.serialize(a)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getById(actorUserId: string, id: string) {
    const announcement = await this.prisma.announcement.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, fullName: true } },
      },
    });
    if (!announcement) {
      throw new NotFoundException('Announcement not found');
    }

    await this.groupAccess.requireMembership(actorUserId, announcement.groupId);
    return this.serialize(announcement);
  }

  async update(
    actorUserId: string,
    id: string,
    dto: UpdateAnnouncementDto,
  ) {
    const existing = await this.prisma.announcement.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Announcement not found');
    }

    await this.groupAccess.requireRoles(actorUserId, existing.groupId, [
      'SECRETARY',
      'CHAIRPERSON',
    ]);

    const updated = await this.prisma.announcement.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.content !== undefined ? { content: dto.content.trim() } : {}),
        ...(dto.pinned !== undefined ? { pinned: dto.pinned } : {}),
      },
      include: {
        createdBy: { select: { id: true, fullName: true } },
      },
    });

    await this.auditLogs.log({
      groupId: existing.groupId,
      userId: actorUserId,
      action: 'ANNOUNCEMENT_UPDATED',
      entityType: 'Announcement',
      entityId: id,
      category: 'GROUP',
      description: `Updated announcement "${updated.title}"`,
    });

    return this.serialize(updated);
  }

  async remove(actorUserId: string, id: string): Promise<void> {
    const existing = await this.prisma.announcement.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Announcement not found');
    }

    await this.groupAccess.requireRoles(actorUserId, existing.groupId, [
      'SECRETARY',
      'CHAIRPERSON',
    ]);

    await this.prisma.announcement.delete({ where: { id } });

    await this.auditLogs.log({
      groupId: existing.groupId,
      userId: actorUserId,
      action: 'ANNOUNCEMENT_DELETED',
      entityType: 'Announcement',
      entityId: id,
      category: 'GROUP',
      description: `Deleted announcement "${existing.title}"`,
    });
  }
}
