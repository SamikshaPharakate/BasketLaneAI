import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import type { NotificationType } from '../models/Notification.js';

export async function notifyUser(
  userId: string | undefined,
  type: NotificationType,
  title: string,
  message: string,
  link?: string,
): Promise<void> {
  try {
    if (userId) {
      await Notification.create({ userId, type, title, message, link });
      return;
    }
    // Broadcast to all active admins/agents for system-level events
    const users = await User.find({ status: 'active' }).select('_id').lean();
    if (users.length) {
      await Notification.insertMany(
        users.map((u) => ({ userId: u._id, type, title, message, link })),
      );
    }
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Failed to create notification:', err);
  }
}

export async function listNotifications(userId: string, unreadOnly = false) {
  const filter: Record<string, unknown> = { $or: [{ userId }, { userId: { $exists: false } }] };
  if (unreadOnly) filter.read = false;
  return Notification.find(filter).sort({ createdAt: -1 }).limit(100).lean();
}

export async function markRead(id: string, userId: string) {
  return Notification.findOneAndUpdate(
    { _id: id, $or: [{ userId }, { userId: { $exists: false } }] },
    { read: true },
    { new: true },
  ).lean();
}

export async function markAllRead(userId: string) {
  await Notification.updateMany(
    { $or: [{ userId }, { userId: { $exists: false } }], read: false },
    { read: true },
  );
}
