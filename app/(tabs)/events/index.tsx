import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { eventLabel } from '../../../src/i18n/format';
import { useLanguage } from '../../../src/i18n/provider';
import { useCallback, useDeferredValue, useState } from 'react';

import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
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

export default function EventsListScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();
  const EVENT_FILTER_OPTIONS: Array<{ label: string; value: EventFilter }> = [
    { label: t("All", "အားလုံး"), value: 'all' },
    { label: t("Birthday", "မွေးနေ့"), value: 'birthday' },
    { label: t("Anniversary", "နှစ်ပတ်လည်"), value: 'anniversary' },
    { label: t("Custom", "အခြား"), value: 'custom' },
  ];

  const EVENT_SORT_OPTIONS: Array<{ label: string; value: EventSort }> = [
    { label: t("Upcoming", "အနီးဆုံးရက်"), value: 'upcoming' },
    { label: t("Title A-Z", "အမည် အစဉ်လိုက်"), value: 'title_asc' },
    { label: t("Title Z-A", "အမည် ပြောင်းပြန်"), value: 'title_desc' },
    { label: t("Longest Wait", "အဝေးဆုံးရက်"), value: 'longest_wait' },
  ];

  const EVENT_SCOPE_OPTIONS: Array<{ label: string; value: EventScope }> = [
    { label: t("Active", "လက်ရှိ"), value: 'active' },
    { label: t("Archived", "သီးသန့်"), value: 'archived' },
  ];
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
        eventLabel(item.type, language),
        item.recurrence,
        item.notes ?? '',
      ]
        .join(' ')
        .toLowerCase();

      return searchable.includes(normalizedQuery);
    })
    .sort((left, right) => {
      if (activeSort === 'title_asc') {
        return left.title.localeCompare(right.title, language);
      }

      if (activeSort === 'title_desc') {
        return right.title.localeCompare(left.title, language);
      }

      if (activeSort === 'longest_wait') {
        const daysComparison = right.computed.daysUntil - left.computed.daysUntil;
        if (daysComparison !== 0) {
          return daysComparison;
        }

        return left.title.localeCompare(right.title, language);
      }

      const nextDateComparison = left.computed.nextOccurrenceDate.localeCompare(
        right.computed.nextOccurrenceDate
      );
      if (nextDateComparison !== 0) {
        return nextDateComparison;
      }

      return left.title.localeCompare(right.title, language);
    });
  const hasRefinements = searchQuery.trim().length > 0 || activeFilter !== 'all' || activeSort !== 'upcoming';

  function closeSearch() {
    setSearchQuery('');
    setIsSearchVisible(false);
  }

  function resetOptions() {
    setActiveFilter('all');
    setActiveSort('upcoming');
  }

  return (
    <Page title={t("All Events", "မှတ်တမ်းများ")} subtitle="" safeAreaEdges={['left', 'right']} showHero={false}>
      <View style={styles.header}>
        <Text style={{ flex: 1, fontWeight: '800', fontSize: 18, color: colors.textPrimary }}>
          {t('Showing', 'စုစုပေါင်း')} {visibleItems.length}
        </Text>
        <View style={styles.headerActions}>
          <Pressable
            accessibilityLabel={t("Add event", "အသစ်ထည့်ရန်")}
            onPress={() => {
              router.push('/events/new');
            }}
            style={[styles.iconButton, styles.primaryIconButton]}
          >
            <Ionicons color={colors.accentText} name="add" size={20} />
          </Pressable>
          <Pressable
            accessibilityLabel={t("Search events", "ရှာဖွေရန်")}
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
            accessibilityLabel={t("Filter and sort events", "စစ်ထုတ်ပြီး စီရန်")}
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
            placeholder={t('Search names, notes or types', 'အမည်၊ မှတ်စု သို့မဟုတ် အမျိုးအစား ရှာပါ')}
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            value={searchQuery}
          />
          <Pressable accessibilityLabel={t("Close search", "ရှာဖွေမှု ပိတ်ရန်")} onPress={closeSearch}>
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
          <Text style={styles.loadingText}>{t("Loading events...", "ဖွင့်နေသည်…")}</Text>
        </View>
      ) : null}

      {!loading && totalItems === 0 ? (
        <SectionCard
          eyebrow={t("Get started", "စတင်ရန်")}
          title={t("No saved events", "မှတ်တမ်းမရှိသေးပါ")}
          description={t("Use the add button above to create your first event.", "အပေါ်က အပေါင်းပုံကို နှိပ်ပြီး ပထမဆုံးမှတ်တမ်း ထည့်ပါ။")}
        />
      ) : null}

      {!loading && activeScope === 'active' && activeItems.length === 0 && archivedItems.length > 0 ? (
        <SectionCard
          eyebrow={t("Active", "လက်ရှိ")}
          title={t("No active events", "လက်ရှိမှတ်တမ်း မရှိပါ")}
          description={t("Everything is currently archived. Switch to Archived whenever you want to restore one.", "သီးသန့်ထဲမှာ ပြန်ဖွင့်နိုင်ပါတယ်။")}
        />
      ) : null}

      {!loading && totalItems > 0 && activeScope === 'archived' && archivedItems.length === 0 ? (
        <SectionCard
          eyebrow={t("Archive", "သီးသန့်")}
          title={t("No archived events", "သီးသန့်သိမ်းထားတာ မရှိသေးပါ")}
          description={t("Archived events will appear here after you archive them from an event detail screen.", "အသေးစိတ်ထဲကနေ သီးသန့်သိမ်းလိုက်ရင် ဒီမှာ မြင်ရပါမယ်။")}
        />
      ) : null}

      {!loading && sourceItems.length > 0 && visibleItems.length === 0 ? (
        <SectionCard
          eyebrow={t("No matches", "ရှာဖွေမှု")}
          title={t("Nothing matched", "ရှာမတွေ့ပါ")}
          description={t('Try another search or clear your filters.', 'အခြားစာလုံးနဲ့ ရှာပါ သို့မဟုတ် စစ်ထုတ်မှုကို ဖယ်ပါ။')}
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
          <ScrollView style={{ maxHeight: '90%', backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl }}
            contentContainerStyle={[styles.sheetCard, { paddingBottom: insets.bottom + spacing.lg }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{t("Filter & Sort", "စစ်ထုတ်ပြီး စီရန်")}</Text>
              {activeFilter !== 'all' || activeSort !== 'upcoming' ? (
                <Pressable onPress={resetOptions}>
                  <Text style={styles.sheetResetText}>{t("Reset", "မူလအတိုင်း")}</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.sheetSection}>
              <Text style={styles.sheetSectionLabel}>{t("Type", "အမျိုးအစား")}</Text>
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
              <Text style={styles.sheetSectionLabel}>{t("Sort by", "အစီအစဉ်")}</Text>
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
              <Text style={styles.sheetDoneButtonText}>{t("Done", "ပြီးပါပြီ")}</Text>
            </Pressable>
          </ScrollView>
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
      alignSelf: 'stretch',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 999,
      borderWidth: 1,
      flexDirection: 'row',
      padding: 4,
    },
    scopeButton: {
      alignItems: 'center',
      flex: 1,
      borderRadius: 999,
      minHeight: 42,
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
