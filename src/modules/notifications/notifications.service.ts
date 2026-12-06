import { Injectable, NotFoundException } from '@nestjs/common';
import {
  normalizePagination,
  type PaginatedMetaDto,
  type PaginationQueryDto,
} from '../../common/index.js';
import {
  MembershipStatus,
  NotificationType,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface NotificationDto {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  createdAt: string;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(
    userId: string,
    query: PaginationQueryDto & { unreadOnly?: boolean | string },
  ): Promise<{ data: NotificationDto[]; meta: PaginatedMetaDto }> {
    const { page, limit, skip } = normalizePagination(query);
    const unreadOnly =
      query.unreadOnly === true || query.unreadOnly === 'true';

    const where = {
      userId,
      ...(unreadOnly ? { isRead: false } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
    ]);

    return {
      data: items.map((n) => ({
        id: n.id,
        userId: n.userId,
        title: n.title,
        message: n.message,
        type: n.type,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getUnreadCount(userId: string): Promise<{ unreadCount: number }> {
    const unreadCount = await this.prisma.notification.count({
      where: { userId, isRead: false },
    });
    return { unreadCount };
  }

  async markAsRead(userId: string, id: string): Promise<NotificationDto> {
    const existing = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Notification not found');
    }

    const updated = await this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });

    return {
      id: updated.id,
      userId: updated.userId,
      title: updated.title,
      message: updated.message,
      type: updated.type,
      isRead: updated.isRead,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  async markAllAsRead(userId: string): Promise<{ count: number }> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { count: result.count };
  }

  async remove(userId: string, id: string): Promise<void> {
    const existing = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Notification not found');
    }
    await this.prisma.notification.delete({ where: { id } });
  }

  async notifyUser(input: {
    userId: string;
    title: string;
    message: string;
    type?: NotificationType;
  }): Promise<void> {
    try {
      await this.prisma.notification.create({
        data: {
          userId: input.userId,
          title: input.title,
          message: input.message,
          type: input.type ?? NotificationType.SYSTEM,
        },
      });
    } catch {
      // Non-blocking notification helper
    }
  }

  async notifyGroupMembers(input: {
    groupId: string;
    title: string;
    message: string;
    type: NotificationType;
    excludeUserId?: string;
  }): Promise<void> {
    try {
      const members = await this.prisma.groupMembership.findMany({
        where: {
          groupId: input.groupId,
          status: MembershipStatus.ACTIVE,
          ...(input.excludeUserId
            ? { userId: { not: input.excludeUserId } }
            : {}),
        },
        select: { userId: true },
      });

      if (members.length === 0) {
        return;
      }

      await this.prisma.notification.createMany({
        data: members.map((m) => ({
          userId: m.userId,
          title: input.title,
          message: input.message,
          type: input.type,
        })),
      });
    } catch {
      // Non-blocking notification helper
    }
  }
}
