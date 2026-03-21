export type NotificationHistoryRecord = {
  id: string;
  eventId: string;
  notificationId: string;
  title: string;
  message: string;
  scheduledAt: string;
  triggeredAt: string | null;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
};
