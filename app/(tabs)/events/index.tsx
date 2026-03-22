import { useCallback, useDeferredValue, useState } from 'react';

import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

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
import { radius, spacing, type ThemeColors } from '../../../src/theme/tokens';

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
  const [isSearchVisible, setIsSearchVisible] = useState(false);
  const [isOptionsVisible, setIsOptionsVisible] = useState(false);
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
  const visibleItems = [...sourceItems]
    .filter((item) => {
      if (activeFilter !== 'all' && item.type !== activeFilter) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const searchable = [
        item.title,
        item.relation ?? '',
        item.type,
        item.recurrence,
        item.notes ?? '',
      ]
        .join(' ')
        .toLowerCase();

      return searchable.includes(normalizedQuery);
    })
    .sort((left, right) => {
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
  const hasRefinements = searchQuery.trim().length > 0 || activeFilter !== 'all' || activeSort !== 'upcoming';
  const visibleScopeLabel = activeScope === 'archived' ? 'archived' : 'active';

  function closeSearch() {
    setSearchQuery('');
    setIsSearchVisible(false);
  }

  function resetOptions() {
    setActiveFilter('all');
    setActiveSort('upcoming');
  }

  return (
    <Page title="All Events" subtitle="" safeAreaEdges={['left', 'right']} showHero={false}>
      <View style={styles.header}>
        <View style={styles.headerActions}>
          <Pressable
            accessibilityLabel="Add event"
            onPress={() => {
              router.push('/events/new');
            }}
            style={[styles.iconButton, styles.primaryIconButton]}
          >
            <Ionicons color={colors.accentText} name="add" size={20} />
          </Pressable>
          <Pressable
            accessibilityLabel="Search events"
            onPress={() => {
              setIsSearchVisible((current) => !current);
            }}
            style={[
              styles.iconButton,
              isSearchVisible ? styles.iconButtonActive : styles.iconButtonIdle,
            ]}
          >
            <Ionicons
              color={isSearchVisible ? colors.accent : colors.textPrimary}
              name="search"
              size={18}
            />
          </Pressable>
          <Pressable
            accessibilityLabel="Filter and sort events"
            onPress={() => {
              setIsOptionsVisible(true);
            }}
            style={[
              styles.iconButton,
              hasRefinements ? styles.iconButtonActive : styles.iconButtonIdle,
            ]}
          >
            <Ionicons
              color={hasRefinements ? colors.accent : colors.textPrimary}
              name="options-outline"
              size={18}
            />
          </Pressable>
        </View>
      </View>

      {isSearchVisible ? (
        <View style={styles.searchShell}>
          <Ionicons color={colors.textMuted} name="search" size={18} />
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            clearButtonMode="while-editing"
            onChangeText={setSearchQuery}
            placeholder={`Search ${visibleScopeLabel} events`}
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            value={searchQuery}
          />
          <Pressable accessibilityLabel="Close search" onPress={closeSearch}>
            <Ionicons color={colors.textMuted} name="close" size={18} />
          </Pressable>
        </View>
      ) : null}

      <View style={styles.scopeToggle}>
        {EVENT_SCOPE_OPTIONS.map((option) => {
          const selected = activeScope === option.value;

          return (
            <Pressable
              key={option.value}
              onPress={() => {
                setActiveScope(option.value);
              }}
              style={[
                styles.scopeButton,
                selected ? styles.scopeButtonActive : styles.scopeButtonIdle,
              ]}
            >
              <Text
                style={[
                  styles.scopeButtonText,
                  selected ? styles.scopeButtonTextActive : styles.scopeButtonTextIdle,
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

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
          description="Use the add button above to create your first event."
        />
      ) : null}

      {!loading && activeScope === 'active' && activeItems.length === 0 && archivedItems.length > 0 ? (
        <SectionCard
          eyebrow="Active"
          title="No active events"
          description="Everything is currently archived. Switch to Archived whenever you want to restore one."
        />
      ) : null}

      {!loading && activeScope === 'archived' && archivedItems.length === 0 ? (
        <SectionCard
          eyebrow="Archive"
          title="No archived events"
          description="Archived events will appear here after you archive them from an event detail screen."
        />
      ) : null}

      {!loading && sourceItems.length > 0 && visibleItems.length === 0 ? (
        <SectionCard
          eyebrow="No matches"
          title="Nothing matched"
          description={`Try a different search or reset the active filters for your ${visibleScopeLabel} events.`}
        />
      ) : null}

      {!loading && visibleItems.length > 0 ? (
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

      <Modal
        animationType="slide"
        onRequestClose={() => {
          setIsOptionsVisible(false);
        }}
        transparent
        visible={isOptionsVisible}
      >
        <View style={styles.sheetRoot}>
          <Pressable
            onPress={() => {
              setIsOptionsVisible(false);
            }}
            style={styles.sheetBackdrop}
          />
          <View style={styles.sheetCard}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Filter & Sort</Text>
              {activeFilter !== 'all' || activeSort !== 'upcoming' ? (
                <Pressable onPress={resetOptions}>
                  <Text style={styles.sheetResetText}>Reset</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.sheetSection}>
              <Text style={styles.sheetSectionLabel}>Type</Text>
              <View style={styles.sheetOptionList}>
                {EVENT_FILTER_OPTIONS.map((option) => {
                  const selected = activeFilter === option.value;

                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => {
                        setActiveFilter(option.value);
                      }}
                      style={[
                        styles.sheetOption,
                        selected ? styles.sheetOptionSelected : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.sheetOptionText,
                          selected ? styles.sheetOptionTextSelected : null,
                        ]}
                      >
                        {option.label}
                      </Text>
                      {selected ? (
                        <Ionicons color={colors.accent} name="checkmark" size={18} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.sheetSection}>
              <Text style={styles.sheetSectionLabel}>Sort by</Text>
              <View style={styles.sheetOptionList}>
                {EVENT_SORT_OPTIONS.map((option) => {
                  const selected = activeSort === option.value;

                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => {
                        setActiveSort(option.value);
                      }}
                      style={[
                        styles.sheetOption,
                        selected ? styles.sheetOptionSelected : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.sheetOptionText,
                          selected ? styles.sheetOptionTextSelected : null,
                        ]}
                      >
                        {option.label}
                      </Text>
                      {selected ? (
                        <Ionicons color={colors.accent} name="checkmark" size={18} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Pressable
              onPress={() => {
                setIsOptionsVisible(false);
              }}
              style={styles.sheetDoneButton}
            >
              <Text style={styles.sheetDoneButtonText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    header: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'flex-end',
    },
    headerActions: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    iconButton: {
      alignItems: 'center',
      borderRadius: 999,
      height: 42,
      justifyContent: 'center',
      width: 42,
    },
    primaryIconButton: {
      backgroundColor: colors.accent,
    },
    iconButtonIdle: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
    },
    iconButtonActive: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accent,
      borderWidth: 1,
    },
    searchShell: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.lg,
      borderWidth: 1,
      flexDirection: 'row',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
    },
    searchInput: {
      color: colors.textPrimary,
      flex: 1,
      fontSize: 15,
      minHeight: 48,
      paddingVertical: spacing.sm,
    },
    scopeToggle: {
      alignSelf: 'flex-start',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 999,
      borderWidth: 1,
      flexDirection: 'row',
      padding: 4,
    },
    scopeButton: {
      borderRadius: 999,
      minHeight: 34,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    scopeButtonActive: {
      backgroundColor: colors.accentSoft,
    },
    scopeButtonIdle: {
      backgroundColor: 'transparent',
    },
    scopeButtonText: {
      fontSize: 13,
      fontWeight: '700',
    },
    scopeButtonTextActive: {
      color: colors.accent,
    },
    scopeButtonTextIdle: {
      color: colors.textMuted,
    },
    list: {
      gap: spacing.sm,
    },
    loadingState: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.xl,
    },
    loadingText: {
      color: colors.textMuted,
      fontSize: 14,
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
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      gap: spacing.lg,
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.lg,
      paddingTop: spacing.sm,
    },
    sheetHandle: {
      alignSelf: 'center',
      backgroundColor: colors.border,
      borderRadius: 999,
      height: 5,
      width: 56,
    },
    sheetHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    sheetTitle: {
      color: colors.textPrimary,
      fontSize: 20,
      fontWeight: '800',
    },
    sheetResetText: {
      color: colors.accent,
      fontSize: 14,
      fontWeight: '700',
    },
    sheetSection: {
      gap: spacing.sm,
    },
    sheetSectionLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    sheetOptionList: {
      gap: spacing.sm,
    },
    sheetOption: {
      alignItems: 'center',
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: 1,
      flexDirection: 'row',
      justifyContent: 'space-between',
      minHeight: 52,
      paddingHorizontal: spacing.md,
    },
    sheetOptionSelected: {
      borderColor: colors.accent,
    },
    sheetOptionText: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '600',
    },
    sheetOptionTextSelected: {
      color: colors.accent,
    },
    sheetDoneButton: {
      alignItems: 'center',
      backgroundColor: colors.accent,
      borderRadius: 999,
      justifyContent: 'center',
      minHeight: 50,
      marginTop: spacing.xs,
    },
    sheetDoneButtonText: {
      color: colors.accentText,
      fontSize: 15,
      fontWeight: '700',
    },
  });
}
