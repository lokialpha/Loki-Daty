import type {
  EventRecord,
  ReminderRecord,
  SettingsRecord,
} from '../../features/events/domain/types';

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
