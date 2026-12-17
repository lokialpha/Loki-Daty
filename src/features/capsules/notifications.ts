import { cancelScheduledNotificationAsync } from 'expo-notifications/build/cancelScheduledNotificationAsync';
import { getAllScheduledNotificationsAsync } from 'expo-notifications/build/getAllScheduledNotificationsAsync';
import { SchedulableTriggerInputTypes } from 'expo-notifications/build/Notifications.types';
import { scheduleNotificationAsync } from 'expo-notifications/build/scheduleNotificationAsync';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { translator } from '../../i18n/format';
import { getLanguage } from '../../i18n/provider';
import { getNotificationPermissionStatusAsync, prepareNotificationRuntimeAsync } from '../../lib/notifications/service';
import { capsuleIdPattern, capsuleIsReady } from './model';
import { listCapsuleSummaries, type CapsuleSummary } from './storage';

export function parseCapsuleNotification(data: Record<string, unknown> | undefined) {
  return data?.kind === 'capsule_ready' && typeof data.capsuleId === 'string' && capsuleIdPattern.test(data.capsuleId)
    ? data.capsuleId : null;
}

export async function scheduleCapsuleNotification(capsule: Pick<CapsuleSummary, 'id' | 'unlockAt'>) {
  await prepareNotificationRuntimeAsync();
  const t = translator(getLanguage());
  await scheduleNotificationAsync({
    identifier: 'capsule-ready-' + capsule.id,
    content: {
      title: t('A Time Capsule is ready', 'အမှတ်တရသေတ္တာ ဖွင့်လို့ရပါပြီ'),
      body: t('A memory is waiting for you in Loki Daty.', 'Loki Daty မှာ သင့်အမှတ်တရတစ်ခု စောင့်နေပါတယ်။'),
      data: { kind: 'capsule_ready', capsuleId: capsule.id, unlockAt: capsule.unlockAt },
    },
    trigger: { type: SchedulableTriggerInputTypes.DATE, date: new Date(capsule.unlockAt), channelId: 'default' },
  });
}

export async function syncCapsuleNotifications(db: SQLiteDatabase) {
  if (Platform.OS === 'web' || await getNotificationPermissionStatusAsync() !== 'granted') return;
  const scheduled = await getAllScheduledNotificationsAsync();
  const planned = new Map((await listCapsuleSummaries(db))
    .filter((capsule) => capsule.notify && !capsuleIsReady(capsule.unlockAt))
    .map((capsule) => [capsule.id, capsule]));

  for (const notification of scheduled) {
    const data = notification.content.data;
    const id = parseCapsuleNotification(data);
    if (!id) continue;
    const expected = planned.get(id);
    if (expected && expected.unlockAt === data?.unlockAt) planned.delete(id);
    else await cancelScheduledNotificationAsync(notification.identifier);
  }
  for (const capsule of planned.values()) {
    if (!capsuleIsReady(capsule.unlockAt)) await scheduleCapsuleNotification(capsule);
  }
}

export function cancelCapsuleNotification(id: string) {
  return cancelScheduledNotificationAsync('capsule-ready-' + id);
}
