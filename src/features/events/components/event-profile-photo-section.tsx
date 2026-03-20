import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SectionCard } from '../../../components/section-card';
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
  const styles = createStyles(colors);

  return (
    <SectionCard
      eyebrow="Profile"
      title="Profile photo"
      description="This image appears in front of the event name across the app."
    >
      <View style={styles.photoPreviewRow}>
        <EventAvatar imageUri={imageUri} label={label} size={72} />
        <View style={styles.photoCopy}>
          <Text style={styles.photoTitle}>
            {imageUri ? 'Custom photo saved' : 'Default photo active'}
          </Text>
          <Text style={styles.photoDescription}>
            {imageUri
              ? 'Upload a new one or remove it to fall back to the default profile image.'
              : 'Upload a custom photo for this event, or leave the default profile image in place.'}
          </Text>
        </View>
      </View>

      <View style={styles.mediaActionStack}>
        <Pressable
          disabled={actionBusy}
          onPress={onPick}
          style={[styles.mediaPrimaryAction, actionBusy ? styles.actionDisabled : null]}
        >
          <Text style={styles.mediaPrimaryActionText}>
            {mediaAction === 'profile_pick'
              ? 'Uploading Profile Photo...'
              : imageUri
                ? 'Upload New Profile Photo'
                : 'Upload Profile Photo'}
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
                ? 'Removing Profile Photo...'
                : 'Remove Profile Photo'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </SectionCard>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    photoPreviewRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing.md,
      marginBottom: spacing.md,
    },
    photoCopy: {
      flex: 1,
      gap: spacing.xs,
    },
    photoTitle: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: '700',
    },
    photoDescription: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    mediaActionStack: {
      gap: spacing.sm,
    },
    mediaPrimaryAction: {
      alignItems: 'center',
      backgroundColor: colors.accent,
      borderRadius: 999,
      justifyContent: 'center',
      minHeight: 48,
      paddingHorizontal: spacing.md,
    },
    mediaPrimaryActionText: {
      color: colors.accentText,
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
