import { useCallback, useDeferredValue, useState } from 'react';

import { Link, router, useFocusEffect } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { Page } from '../../../src/components/page';
import { SectionCard } from '../../../src/components/section-card';
import { isReleasedSQLiteHandleError } from '../../../src/db/errors';
import { EventCard } from '../../../src/features/events/components/event-card';
import {
  listArchivedEventItems,
  listEventItems,
} from '../../../src/features/events/data/service';
import type { EventListItem, EventType } from '../../../src/features/events/domain/types';
import { useTheme } from '../../../src/theme/provider';
import { spacing, type ThemeColors } from '../../../src/theme/tokens';

type EventFilter = 'all' | EventType;
type EventSort = 'upcoming' | 'title_asc' | 'title_desc' | 'longest_wait';
type EventScope = 'active' | 'archived';

const EVENT_FILTER_OPTIONS: Array<{ label: string; value: EventFilter }> = [
  { label: 'All', value: 'all' },
  { label: 'Birthday', value: 'birthday' },
  { label: 'Anniversary', value: 'anniversary' },
  { label: 'Custom', value: 'custom' },
];

const EVENT_SORT_OPTIONS: Array<{ label: string; value: EventSort }> = [
  { label: 'Upcoming', value: 'upcoming' },
  { label: 'Title A-Z', value: 'title_asc' },
  { label: 'Title Z-A', value: 'title_desc' },
  { label: 'Longest Wait', value: 'longest_wait' },
];

const EVENT_SCOPE_OPTIONS: Array<{ label: string; value: EventScope }> = [
  { label: 'Active', value: 'active' },
  { label: 'Archived', value: 'archived' },
];

export default function EventsListScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [activeItems, setActiveItems] = useState<EventListItem[]>([]);
  const [archivedItems, setArchivedItems] = useState<EventListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<EventFilter>('all');
  const [activeSort, setActiveSort] = useState<EventSort>('upcoming');
  const [activeScope, setActiveScope] = useState<EventScope>('active');
  const deferredSearchQuery = useDeferredValue(searchQuery);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function load() {
        try {
          setLoading(true);
          const [nextActiveItems, nextArchivedItems] = await Promise.all([
            listEventItems(db),
            listArchivedEventItems(db),
          ]);
          if (active) {
            setActiveItems(nextActiveItems);
            setArchivedItems(nextArchivedItems);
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

  const sourceItems = activeScope === 'archived' ? archivedItems : activeItems;
  const totalItems = activeItems.length + archivedItems.length;
  const normalizedQuery = deferredSearchQuery.trim().toLowerCase();
  const filteredItems = sourceItems.filter((item) => {
    if (activeFilter !== 'all' && item.type !== activeFilter) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const searchable = [
      item.title,
      item.type,
      item.recurrence,
      item.notes ?? '',
    ]
      .join(' ')
      .toLowerCase();

    return searchable.includes(normalizedQuery);
  });
  const visibleItems = [...filteredItems].sort((left, right) => {
    if (activeSort === 'title_asc') {
      return left.title.localeCompare(right.title);
    }

    if (activeSort === 'title_desc') {
      return right.title.localeCompare(left.title);
    }

    if (activeSort === 'longest_wait') {
      const daysComparison = right.computed.daysUntil - left.computed.daysUntil;
      if (daysComparison !== 0) {
        return daysComparison;
      }

      return left.title.localeCompare(right.title);
    }

    const nextDateComparison = left.computed.nextOccurrenceDate.localeCompare(
      right.computed.nextOccurrenceDate
    );
    if (nextDateComparison !== 0) {
      return nextDateComparison;
    }

    return left.title.localeCompare(right.title);
  });
  const hasActiveFilters = searchQuery.trim().length > 0 || activeFilter !== 'all';
  const visibleScopeLabel = activeScope === 'archived' ? 'archived' : 'active';

  return (
    <Page
      title="Events"
      subtitle="Browse active and archived birthdays, anniversaries, and custom dates stored on this device."
    >
      <Link href="/events/new" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>
            {totalItems === 0 ? 'Create First Event' : 'Add Another Event'}
          </Text>
        </Pressable>
      </Link>

      {!loading && totalItems > 0 ? (
        <SectionCard
          eyebrow="Manage"
          title="Search, filter, and switch views"
          description="Work through active events or browse your archive without mixing the two together."
        >
          <View style={styles.searchBlock}>
            <View style={styles.sortSection}>
              <Text style={styles.sortLabel}>View</Text>
              <View style={styles.filterRow}>
                {EVENT_SCOPE_OPTIONS.map((option) => {
                  const selected = activeScope === option.value;

                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => {
                        setActiveScope(option.value);
                      }}
                      style={[
                        styles.filterChip,
                        selected ? styles.filterChipActive : styles.filterChipIdle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          selected ? styles.filterChipTextActive : styles.filterChipTextIdle,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              clearButtonMode="while-editing"
              onChangeText={setSearchQuery}
              placeholder={`Search ${visibleScopeLabel} events...`}
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
              value={searchQuery}
            />

            <View style={styles.filterRow}>
              {EVENT_FILTER_OPTIONS.map((option) => {
                const selected = activeFilter === option.value;

                return (
                  <Pressable
                    key={option.value}
                    onPress={() => {
                      setActiveFilter(option.value);
                    }}
                    style={[
                      styles.filterChip,
                      selected ? styles.filterChipActive : styles.filterChipIdle,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        selected ? styles.filterChipTextActive : styles.filterChipTextIdle,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.sortSection}>
              <Text style={styles.sortLabel}>Sort by</Text>
              <View style={styles.filterRow}>
                {EVENT_SORT_OPTIONS.map((option) => {
                  const selected = activeSort === option.value;

                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => {
                        setActiveSort(option.value);
                      }}
                      style={[
                        styles.filterChip,
                        selected ? styles.filterChipActive : styles.filterChipIdle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          selected ? styles.filterChipTextActive : styles.filterChipTextIdle,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.resultsRow}>
              <Text style={styles.resultsText}>
                {visibleItems.length === sourceItems.length && !hasActiveFilters
                  ? `${sourceItems.length} ${visibleScopeLabel} event${
                      sourceItems.length === 1 ? '' : 's'
                    }`
                  : `Showing ${visibleItems.length} of ${sourceItems.length} ${visibleScopeLabel} event${
                      sourceItems.length === 1 ? '' : 's'
                    }`}
              </Text>

              {hasActiveFilters ? (
                <Pressable
                  onPress={() => {
                    setSearchQuery('');
                    setActiveFilter('all');
                  }}
                >
                  <Text style={styles.clearText}>Clear</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </SectionCard>
      ) : null}

      {loading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.loadingText}>Loading events...</Text>
        </View>
      ) : null}

      {!loading && totalItems === 0 ? (
        <SectionCard
          eyebrow="Empty state"
          title="No saved events"
          description="Create your first event to start tracking upcoming dates and local reminders."
        />
      ) : null}

      {!loading && activeScope === 'active' && activeItems.length === 0 && archivedItems.length > 0 ? (
        <SectionCard
          eyebrow="Active"
          title="No active events"
          description="Everything is currently archived. Switch to Archived to restore one back into your main timeline."
        />
      ) : null}

      {!loading && activeScope === 'archived' && archivedItems.length === 0 ? (
        <SectionCard
          eyebrow="Archive"
          title="No archived events"
          description="Archived events will appear here after you archive them from the event detail screen."
        />
      ) : null}

      {!loading && sourceItems.length > 0 && visibleItems.length === 0 ? (
        <SectionCard
          eyebrow="No matches"
          title="Nothing matched this search"
          description={`Try a different keyword, or clear the active filter to see every ${visibleScopeLabel} event again.`}
        />
      ) : null}

      {!loading && sourceItems.length > 0 ? (
        <View style={styles.list}>
          {visibleItems.map((item) => (
            <EventCard
              item={item}
              key={item.id}
              onPress={() => {
                router.push(`/events/${item.id}`);
              }}
            />
          ))}
        </View>
      ) : null}
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    list: {
      gap: spacing.md,
    },
    searchBlock: {
      gap: spacing.md,
      marginTop: spacing.sm,
    },
    searchInput: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 999,
      borderWidth: 1,
      color: colors.textPrimary,
      fontSize: 16,
      minHeight: 52,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    filterRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    sortSection: {
      gap: spacing.sm,
    },
    sortLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    filterChip: {
      borderRadius: 999,
      minHeight: 40,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
    },
    filterChipActive: {
      backgroundColor: colors.accent,
    },
    filterChipIdle: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.border,
      borderWidth: 1,
    },
    filterChipText: {
      fontSize: 13,
      fontWeight: '700',
    },
    filterChipTextActive: {
      color: colors.accentText,
    },
    filterChipTextIdle: {
      color: colors.textPrimary,
    },
    resultsRow: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    resultsText: {
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: '600',
    },
    clearText: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: '700',
    },
    button: {
      alignItems: 'center',
      backgroundColor: colors.accent,
      borderRadius: 999,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    buttonText: {
      color: colors.accentText,
      fontSize: 16,
      fontWeight: '700',
    },
    loadingState: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.lg,
    },
    loadingText: {
      color: colors.textMuted,
      fontSize: 14,
    },
  });
}
