import type {
  EventRecord,
  ReminderRecord,
  SettingsRecord,
} from '../../features/events/domain/types';
import type { NotificationHistoryRecord } from '../../features/notifications/domain/types';

export interface EventsRepository {
  list(): Promise<EventRecord[]>;
  listArchived(): Promise<EventRecord[]>;
  listAll(): Promise<EventRecord[]>;
  getById(id: string): Promise<EventRecord | null>;
  create(event: EventRecord): Promise<void>;
  update(event: EventRecord): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface RemindersRepository {
  list(): Promise<ReminderRecord[]>;
  listByEventId(eventId: string): Promise<ReminderRecord[]>;
  replaceForEvent(eventId: string, reminders: ReminderRecord[]): Promise<void>;
  removeByEventId(eventId: string): Promise<void>;
}

export interface SettingsRepository {
  get(): Promise<SettingsRecord | null>;
  save(settings: SettingsRecord): Promise<void>;
}

export interface NotificationHistoryRepository {
  listDelivered(): Promise<NotificationHistoryRecord[]>;
  countUnread(): Promise<number>;
  getByNotificationId(notificationId: string): Promise<NotificationHistoryRecord | null>;
  upsert(record: NotificationHistoryRecord): Promise<void>;
  replacePendingForEvent(
    eventId: string,
    records: NotificationHistoryRecord[]
  ): Promise<void>;
  remove(id: string): Promise<void>;
  setReadState(id: string, isRead: boolean): Promise<void>;
  removeByEventId(eventId: string): Promise<void>;
  removeAll(): Promise<void>;
}
