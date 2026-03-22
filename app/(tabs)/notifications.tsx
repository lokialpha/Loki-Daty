import { useCallback, useState } from 'react';

import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { format, isToday } from 'date-fns';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Page } from '../../src/components/page';
import { isReleasedSQLiteHandleError } from '../../src/db/errors';
import {
  listNotificationHistory,
  removeNotificationHistory,
  setNotificationHistoryReadState,
} from '../../src/features/notifications/data/service';
import type { NotificationHistoryRecord } from '../../src/features/notifications/domain/types';
import { useTheme } from '../../src/theme/provider';
import { radius, spacing, type ThemeColors } from '../../src/theme/tokens';

function sortNotificationHistory(items: NotificationHistoryRecord[]) {
  return [...items].sort((left, right) => {
    if (left.isRead !== right.isRead) {
      return Number(left.isRead) - Number(right.isRead);
    }

    const leftTimestamp = left.triggeredAt ?? left.scheduledAt;
    const rightTimestamp = right.triggeredAt ?? right.scheduledAt;
    return rightTimestamp.localeCompare(leftTimestamp);
  });
}

function formatInboxTime(value: string | null) {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  return isToday(date) ? format(date, 'h:mm a') : format(date, 'MMM d');
}

function createMessagePreview(message: string) {
  return message.replace(/\s+/g, ' ').trim();
}

function formatActionSheetSubtitle(item: NotificationHistoryRecord) {
  const separatorIndex = item.title.indexOf(':');

  if (separatorIndex === -1) {
    return item.title;
  }

  const notificationType = item.title.slice(0, separatorIndex).trim();
  const eventName = item.title.slice(separatorIndex + 1).trim();

  if (!eventName || !notificationType) {
    return item.title;
  }

  return `${eventName} • ${notificationType}`;
}

export default function NotificationsScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = createStyles(colors, insets.bottom);
  const [items, setItems] = useState<NotificationHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [activeSheetItem, setActiveSheetItem] = useState<NotificationHistoryRecord | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function load() {
        try {
          setLoading(true);
          const nextItems = await listNotificationHistory(db);
          if (active) {
            setItems(nextItems);
            setLoading(false);
          }
        } catch (error) {
          if (!isReleasedSQLiteHandleError(error)) {
            console.error(error);
          }

          if (active) {
            setLoading(false);
          }
        }
      }

      void load();

      return () => {
        active = false;
      };
    }, [db])
  );

  const unreadCount = items.filter((item) => !item.isRead).length;

  function openNotificationMenu(item: NotificationHistoryRecord) {
    setActiveSheetItem(item);
  }

  function closeNotificationMenu() {
    setActiveSheetItem(null);
  }

  async function handleOpenNotification(item: NotificationHistoryRecord) {
    setUpdatingId(item.id);
    try {
      if (!item.isRead) {
        await setNotificationHistoryReadState(db, item.id, true);
        setItems((current) =>
          sortNotificationHistory(
            current.map((entry) =>
              entry.id === item.id ? { ...entry, isRead: true } : entry
            )
          )
        );
      }

      closeNotificationMenu();
      router.push(`/events/${item.eventId}`);
    } catch (error) {
      if (!isReleasedSQLiteHandleError(error)) {
        console.error(error);
      }
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleToggleReadState(item: NotificationHistoryRecord) {
    const nextReadState = !item.isRead;
    setUpdatingId(item.id);
    try {
      await setNotificationHistoryReadState(db, item.id, nextReadState);
      setItems((current) =>
        sortNotificationHistory(
          current.map((entry) =>
            entry.id === item.id ? { ...entry, isRead: nextReadState } : entry
          )
        )
      );
      setActiveSheetItem((current) =>
        current?.id === item.id ? { ...current, isRead: nextReadState } : current
      );
    } catch (error) {
      if (!isReleasedSQLiteHandleError(error)) {
        console.error(error);
      }
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDeleteNotification(item: NotificationHistoryRecord) {
    setUpdatingId(item.id);
    try {
      await removeNotificationHistory(db, item.id);
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      closeNotificationMenu();
    } catch (error) {
      if (!isReleasedSQLiteHandleError(error)) {
        console.error(error);
      }
    } finally {
      setUpdatingId(null);
    }
  }

  if (loading) {
    return (
      <Page title="Notifications" subtitle="" safeAreaEdges={['left', 'right']} showHero={false}>
        <View style={styles.loadingState}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.loadingText}>Loading notification history...</Text>
        </View>
      </Page>
    );
  }

  return (
    <Page title="Notifications" subtitle="" safeAreaEdges={['left', 'right']} showHero={false}>
      <View style={styles.summaryRow}>
        <View style={[styles.summaryBadge, styles.summaryBadgeUnread]}>
          <Text style={[styles.summaryBadgeText, styles.summaryBadgeTextUnread]}>
            {unreadCount} unread
          </Text>
        </View>
        <View style={styles.summaryBadge}>
          <Text style={styles.summaryBadgeText}>{items.length} total</Text>
        </View>
        <Text style={styles.summaryCaption}>Stored locally on this device.</Text>
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyPanel}>
          <Text style={styles.emptyTitle}>No notifications yet</Text>
          <Text style={styles.emptyDescription}>
            Triggered reminders will stay visible here after they leave the phone tray.
          </Text>
        </View>
      ) : (
        <View style={styles.listPanel}>
          {items.map((item, index) => {
            const isBusy = updatingId === item.id;
            const preview = createMessagePreview(item.message);
            const displayTime = formatInboxTime(item.triggeredAt ?? item.scheduledAt);

            return (
              <View key={item.id}>
                <View style={styles.listRow}>
                  <Pressable
                    disabled={isBusy}
                    onLongPress={() => {
                      openNotificationMenu(item);
                    }}
                    onPress={() => {
                      void handleOpenNotification(item);
                    }}
                    style={[styles.rowMain, isBusy ? styles.buttonDisabled : null]}
                  >
                    <View
                      style={[
                        styles.unreadDot,
                        item.isRead ? styles.unreadDotRead : styles.unreadDotUnread,
                      ]}
                    />
                    <View style={styles.rowCopy}>
                      <View style={styles.rowTop}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.itemTitle,
                            item.isRead ? styles.itemTitleRead : styles.itemTitleUnread,
                          ]}
                        >
                          {item.title}
                        </Text>
                        <Text style={styles.itemTime}>{displayTime}</Text>
                      </View>
                      <Text numberOfLines={1} style={styles.itemPreview}>
                        {preview}
                      </Text>
                    </View>
                  </Pressable>
                  <Pressable
                    disabled={isBusy}
                    onPress={() => {
                      openNotificationMenu(item);
                    }}
                    style={[styles.menuButton, isBusy ? styles.buttonDisabled : null]}
                  >
                    <Ionicons color={colors.textMuted} name="ellipsis-horizontal" size={16} />
                  </Pressable>
                </View>
                {index < items.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            );
          })}
        </View>
      )}

      <Modal
        animationType="slide"
        onRequestClose={closeNotificationMenu}
        transparent
        visible={activeSheetItem !== null}
      >
        <View style={styles.sheetRoot}>
          <Pressable onPress={closeNotificationMenu} style={styles.sheetBackdrop} />
          {activeSheetItem ? (
            <View style={styles.sheetCard}>
              <View style={styles.sheetContent}>
                <View style={styles.sheetHandle} />
                <View style={styles.sheetHeader}>
                  <Text style={styles.sheetTitle}>Notification actions</Text>
                  <Text numberOfLines={2} style={styles.sheetSubtitle}>
                    {formatActionSheetSubtitle(activeSheetItem)}
                  </Text>
                </View>

                <View style={styles.sheetActionList}>
                  <Pressable
                    disabled={updatingId === activeSheetItem.id}
                    onPress={() => {
                      void handleOpenNotification(activeSheetItem);
                    }}
                    style={[
                      styles.sheetActionRow,
                      styles.sheetActionRowPrimary,
                      updatingId === activeSheetItem.id ? styles.buttonDisabled : null,
                    ]}
                  >
                    <View style={[styles.sheetActionIcon, styles.sheetActionIconPrimary]}>
                      <Ionicons color={colors.accent} name="open-outline" size={18} />
                    </View>
                    <Text style={[styles.sheetActionText, styles.sheetActionTextPrimary]}>
                      View event
                    </Text>
                    <Ionicons color={colors.textMuted} name="chevron-forward" size={18} />
                  </Pressable>

                  <View style={styles.sheetRowDivider} />

                  <Pressable
                    disabled={updatingId === activeSheetItem.id}
                    onPress={() => {
                      void handleToggleReadState(activeSheetItem);
                    }}
                    style={[
                      styles.sheetActionRow,
                      updatingId === activeSheetItem.id ? styles.buttonDisabled : null,
                    ]}
                  >
                    <View style={styles.sheetActionIcon}>
                      <Ionicons
                        color={colors.textSecondary}
                        name={
                          activeSheetItem.isRead
                            ? 'mail-unread-outline'
                            : 'mail-open-outline'
                        }
                        size={18}
                      />
                    </View>
                    <Text style={styles.sheetActionText}>
                      {activeSheetItem.isRead ? 'Mark as unread' : 'Mark as read'}
                    </Text>
                  </Pressable>

                  <View style={styles.sheetRowDivider} />

                  <Pressable
                    disabled={updatingId === activeSheetItem.id}
                    onPress={() => {
                      void handleDeleteNotification(activeSheetItem);
                    }}
                    style={[
                      styles.sheetActionRow,
                      updatingId === activeSheetItem.id ? styles.buttonDisabled : null,
                    ]}
                  >
                    <View style={[styles.sheetActionIcon, styles.sheetActionIconDanger]}>
                      <Ionicons color={colors.danger} name="trash-outline" size={18} />
                    </View>
                    <Text style={[styles.sheetActionText, styles.sheetActionTextDanger]}>
                      Delete notification
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </Page>
  );
}

function createStyles(colors: ThemeColors, bottomInset: number) {
  return StyleSheet.create({
    loadingState: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xl,
    },
    loadingText: {
      color: colors.textSecondary,
      fontSize: 15,
    },
    summaryRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.sm,
      paddingVertical: spacing.xs,
    },
    summaryBadge: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 999,
      borderWidth: 1,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    summaryBadgeUnread: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accentSoft,
    },
    summaryBadgeText: {
      color: colors.textPrimary,
      fontSize: 12,
      fontWeight: '700',
    },
    summaryBadgeTextUnread: {
      color: colors.accent,
    },
    summaryCaption: {
      color: colors.textMuted,
      flex: 1,
      fontSize: 12,
      textAlign: 'right',
    },
    emptyPanel: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: 1,
      gap: spacing.xs,
      padding: spacing.lg,
    },
    emptyTitle: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '700',
    },
    emptyDescription: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    listPanel: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: 1,
      overflow: 'hidden',
    },
    listRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.xs,
      minHeight: 72,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    rowMain: {
      alignItems: 'center',
      flex: 1,
      flexDirection: 'row',
      gap: spacing.sm,
      minHeight: 56,
      paddingHorizontal: spacing.xs,
      paddingVertical: spacing.xs,
    },
    unreadDot: {
      borderRadius: 999,
      height: 10,
      marginTop: 2,
      width: 10,
    },
    unreadDotUnread: {
      backgroundColor: colors.accent,
    },
    unreadDotRead: {
      backgroundColor: colors.border,
    },
    rowCopy: {
      flex: 1,
      gap: 2,
      minWidth: 0,
    },
    rowTop: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.sm,
    },
    itemTitle: {
      flex: 1,
      fontSize: 15,
      lineHeight: 20,
    },
    itemTitleUnread: {
      color: colors.textPrimary,
      fontWeight: '700',
    },
    itemTitleRead: {
      color: colors.textSecondary,
      fontWeight: '600',
    },
    itemTime: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '600',
    },
    itemPreview: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 18,
    },
    menuButton: {
      alignItems: 'center',
      backgroundColor: colors.surfaceAlt,
      borderRadius: 999,
      height: 32,
      justifyContent: 'center',
      width: 32,
    },
    divider: {
      backgroundColor: colors.border,
      height: StyleSheet.hairlineWidth,
      marginLeft: 56,
    },
    buttonDisabled: {
      opacity: 0.6,
    },
    sheetRoot: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    sheetBackdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(20, 14, 8, 0.28)',
    },
    sheetCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: bottomInset + spacing.md,
    },
    sheetContent: {
      gap: spacing.md,
    },
    sheetHandle: {
      alignSelf: 'center',
      backgroundColor: colors.textMuted,
      borderRadius: 999,
      height: 5,
      opacity: 0.28,
      width: 42,
    },
    sheetHeader: {
      gap: 4,
      paddingTop: spacing.xs,
    },
    sheetTitle: {
      color: colors.textPrimary,
      fontSize: 18,
      fontWeight: '700',
      lineHeight: 22,
    },
    sheetSubtitle: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    sheetActionList: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.lg,
      borderWidth: 1,
      overflow: 'hidden',
    },
    sheetActionRow: {
      alignItems: 'center',
      flexDirection: 'row',
      minHeight: 52,
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    sheetActionRowPrimary: {
      backgroundColor: colors.accentSoft,
    },
    sheetActionIcon: {
      alignItems: 'center',
      backgroundColor: colors.surfaceAlt,
      borderRadius: 999,
      height: 30,
      justifyContent: 'center',
      width: 30,
    },
    sheetActionIconPrimary: {
      backgroundColor: colors.surface,
    },
    sheetActionIconDanger: {
      backgroundColor: colors.dangerSoft,
    },
    sheetRowDivider: {
      backgroundColor: colors.border,
      height: StyleSheet.hairlineWidth,
      marginLeft: spacing.md + 40,
      opacity: 0.7,
    },
    sheetActionText: {
      color: colors.textPrimary,
      flex: 1,
      fontSize: 15,
      fontWeight: '600',
    },
    sheetActionTextPrimary: {
      fontWeight: '700',
    },
    sheetActionTextDanger: {
      color: colors.danger,
    },
  });
}
