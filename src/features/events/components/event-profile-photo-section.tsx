import { useLanguage } from '../../../i18n/provider';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../../theme/provider';
import { spacing, type ThemeColors } from '../../../theme/tokens';
import { EventAvatar } from './event-avatar';

type EventProfilePhotoSectionProps = {
  actionBusy: boolean;
  imageUri: string | null;
  label: string;
  mediaAction: null | 'profile_pick' | 'profile_remove';
  onPick: () => void;
  onRemove: () => void;
};

export function EventProfilePhotoSection({
  actionBusy,
  imageUri,
  label,
  mediaAction,
  onPick,
  onRemove,
}: EventProfilePhotoSectionProps) {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const styles = createStyles(colors);

  return (
    <View style={styles.photoPreviewRow}>
      <EventAvatar imageUri={imageUri} label={label} size={58} />
      <View style={styles.mediaActionStack}>
        <Pressable
          disabled={actionBusy}
          onPress={onPick}
          style={[styles.mediaPrimaryAction, actionBusy ? styles.actionDisabled : null]}
        >
          <Text style={styles.mediaPrimaryActionText}>
            {mediaAction === 'profile_pick'
              ? t("Adding photo…", "ပုံထည့်နေသည်…")
              : imageUri
                ? t("Change photo", "ပုံပြောင်းရန်")
                : t("Add a photo", "ဓာတ်ပုံထည့်ရန်")}
          </Text>
        </Pressable>

        {imageUri ? (
          <Pressable
            disabled={actionBusy}
            onPress={onRemove}
            style={[styles.mediaSecondaryAction, actionBusy ? styles.actionDisabled : null]}
          >
            <Text style={styles.mediaSecondaryActionText}>
              {mediaAction === 'profile_remove'
                ? t("Removing…", "ဖျက်နေသည်…")
                : t("Remove photo", "ပုံဖျက်ရန်")}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    photoPreviewRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.md,
      padding: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: 22,
    },
    mediaActionStack: {
      flex: 1,
      gap: spacing.sm,
    },
    mediaPrimaryAction: {
      alignItems: 'center',
      backgroundColor: colors.accentSoft,
      borderRadius: 999,
      justifyContent: 'center',
      minHeight: 48,
      paddingHorizontal: spacing.md,
    },
    mediaPrimaryActionText: {
      color: colors.accent,
      fontSize: 15,
      fontWeight: '700',
    },
    mediaSecondaryAction: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 999,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 46,
      paddingHorizontal: spacing.md,
    },
    mediaSecondaryActionText: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    actionDisabled: {
      opacity: 0.6,
    },
  });
}
