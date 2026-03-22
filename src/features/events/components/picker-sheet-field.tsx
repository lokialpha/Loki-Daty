import { useState } from 'react';

import { Ionicons } from '@expo/vector-icons';
import {
  FlatList,
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../../theme/provider';
import { radius, spacing, type ThemeColors } from '../../../theme/tokens';

const OPTION_ROW_HEIGHT = 52;

export type PickerSheetOption = {
  value: string;
  label: string;
};

type PickerSheetFieldProps = {
  options: PickerSheetOption[];
  onChange: (value: string) => void;
  placeholder: string;
  sheetSubtitle?: string;
  sheetTitle: string;
  value: string;
};

export function PickerSheetField({
  options,
  onChange,
  placeholder,
  sheetSubtitle,
  sheetTitle,
  value,
}: PickerSheetFieldProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = createStyles(colors, insets.bottom);
  const [isVisible, setIsVisible] = useState(false);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  function openSheet() {
    Keyboard.dismiss();
    setIsVisible(true);
  }

  function closeSheet() {
    setIsVisible(false);
  }

  return (
    <>
      <Pressable onPress={openSheet} style={styles.trigger}>
        <Text style={[styles.valueText, !selectedOption ? styles.placeholderText : null]}>
          {selectedOption?.label ?? placeholder}
        </Text>
        <Ionicons color={colors.textMuted} name="chevron-down" size={18} />
      </Pressable>

      <Modal
        animationType="slide"
        onRequestClose={closeSheet}
        transparent
        visible={isVisible}
      >
        <View style={styles.sheetRoot}>
          <Pressable onPress={closeSheet} style={styles.sheetBackdrop} />
          <View style={styles.sheetCard}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{sheetTitle}</Text>
              {sheetSubtitle ? <Text style={styles.sheetSubtitle}>{sheetSubtitle}</Text> : null}
            </View>

            <FlatList
              contentContainerStyle={styles.sheetListContent}
              data={options}
              getItemLayout={(_, index) => ({
                index,
                length: OPTION_ROW_HEIGHT,
                offset: OPTION_ROW_HEIGHT * index,
              })}
              initialScrollIndex={selectedIndex >= 0 ? selectedIndex : 0}
              keyExtractor={(item) => item.value}
              onScrollToIndexFailed={() => {}}
              renderItem={({ item }) => {
                const selected = item.value === value;

                return (
                  <Pressable
                    onPress={() => {
                      onChange(item.value);
                      closeSheet();
                    }}
                    style={[
                      styles.optionRow,
                      selected ? styles.optionRowSelected : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        selected ? styles.optionTextSelected : null,
                      ]}
                    >
                      {item.label}
                    </Text>
                    {selected ? (
                      <Ionicons color={colors.accent} name="checkmark" size={18} />
                    ) : null}
                  </Pressable>
                );
              }}
              showsVerticalScrollIndicator={false}
              style={styles.sheetList}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

function createStyles(colors: ThemeColors, bottomInset: number) {
  return StyleSheet.create({
    trigger: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: 1,
      flexDirection: 'row',
      gap: spacing.md,
      justifyContent: 'space-between',
      minHeight: 50,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    valueText: {
      color: colors.textPrimary,
      flex: 1,
      fontSize: 16,
      fontWeight: '600',
    },
    placeholderText: {
      color: colors.textMuted,
      fontWeight: '500',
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
      maxHeight: '72%',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: bottomInset + spacing.md,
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
      paddingBottom: spacing.sm,
      paddingTop: spacing.sm,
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
    sheetList: {
      flexGrow: 0,
    },
    sheetListContent: {
      paddingBottom: spacing.xs,
    },
    optionRow: {
      alignItems: 'center',
      borderBottomColor: colors.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: 'row',
      justifyContent: 'space-between',
      minHeight: OPTION_ROW_HEIGHT,
      paddingHorizontal: spacing.sm,
    },
    optionRowSelected: {
      backgroundColor: colors.accentSoft,
    },
    optionText: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '600',
    },
    optionTextSelected: {
      fontWeight: '700',
    },
  });
}
