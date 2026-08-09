import { useCallback, useEffect, useState } from 'react';

import { router, useFocusEffect } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { Page } from '../../src/components/page';
import { SectionCard } from '../../src/components/section-card';
import { isReleasedSQLiteHandleError } from '../../src/db/errors';
import { EventForm } from '../../src/features/events/components/event-form';
import { EventProfilePhotoSection } from '../../src/features/events/components/event-profile-photo-section';
import {
  createEventFromForm,
  getDefaultEventFormValues,
  getSettingsSnapshot,
  updateEventProfileImage,
} from '../../src/features/events/data/service';
import type {
  EventFormData,
  EventFormValues,
} from '../../src/features/events/domain/types';
import {
  clearAllStoredEventImages,
  clearStoredProfileImage,
  moveStoredProfileImageToEvent,
  pickAndStoreProfileImageAsync,
} from '../../src/features/events/lib/media';
import { createId } from '../../src/lib/ids';
import { useTheme } from '../../src/theme/provider';
import { spacing, type ThemeColors } from '../../src/theme/tokens';

export default function NewEventScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [draftMediaId] = useState(() => createId('event_draft_media'));
  const [initialValues, setInitialValues] = useState<EventFormValues>(getDefaultEventFormValues());
  const [profileImageUri, setProfileImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [mediaAction, setMediaAction] = useState<null | 'profile_pick' | 'profile_remove'>(null);

  useEffect(() => {
    return () => {
      void clearAllStoredEventImages(draftMediaId);
    };
  }, [draftMediaId]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function load() {
        try {
          setLoading(true);
          const settings = await getSettingsSnapshot(db);
          if (active) {
            setInitialValues(getDefaultEventFormValues(settings));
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

  async function handlePickProfileImage() {
    setMediaAction('profile_pick');
    try {
      const nextImageUri = await pickAndStoreProfileImageAsync(draftMediaId);
      if (!nextImageUri) {
        return;
      }

      setProfileImageUri(nextImageUri);
    } catch (error) {
      console.error(error);
      Alert.alert('Unable to update photo', 'Try picking a different image file.');
    } finally {
      setMediaAction(null);
    }
  }

  async function handleRemoveProfileImage() {
    setMediaAction('profile_remove');
    try {
      await clearStoredProfileImage(draftMediaId);
      setProfileImageUri(null);
    } catch (error) {
      console.error(error);
      Alert.alert('Unable to remove photo', 'The selected image could not be cleared.');
    } finally {
      setMediaAction(null);
    }
  }

  async function handleSubmit(values: EventFormData) {
    setSubmitting(true);
    try {
      const result = await createEventFromForm(db, values);
      let photoNotice: string | null = null;

      if (profileImageUri) {
        try {
          const nextImageUri = await moveStoredProfileImageToEvent(draftMediaId, result.eventId);
          if (nextImageUri) {
            await updateEventProfileImage(db, result.eventId, nextImageUri);
          } else {
            photoNotice =
              'The event was saved, but the selected profile photo could not be attached. You can upload it later from Edit Event.';
          }
        } catch (error) {
          console.error(error);
          photoNotice =
            'The event was saved, but the selected profile photo could not be attached. You can upload it later from Edit Event.';
        } finally {
          await clearAllStoredEventImages(draftMediaId);
        }
      }

      const notices: string[] = [];
      if (values.remindersEnabled && result.permissionStatus !== 'granted') {
        notices.push(
          'The event was saved, but notification permission was not granted. You can enable reminders later from system settings.'
        );
      }

      if (photoNotice) {
        notices.push(photoNotice);
      }

      if (notices.length > 0) {
        Alert.alert('Event saved', notices.join('\n\n'), [
          {
            text: 'OK',
            onPress: () => {
              router.replace(`/events/${result.eventId}`);
            },
          },
        ]);
        return;
      }

      router.replace(`/events/${result.eventId}`);
    } finally {
      setSubmitting(false);
    }
  }

  const actionBusy = submitting || mediaAction !== null;

  return (
    <Page
      title="Add Event"
      subtitle="Save a birthday, anniversary, or custom important date to the local database."
    >
      {loading ? (
        <SectionCard
          eyebrow="Loading"
          title="Preparing event form"
          description="The current reminder defaults are being loaded from SQLite."
        />
      ) : (
        <View style={styles.content}>
          <EventProfilePhotoSection
            actionBusy={actionBusy}
            imageUri={profileImageUri}
            label={initialValues.title || 'New Event'}
            mediaAction={mediaAction}
            onPick={() => {
              void handlePickProfileImage();
            }}
            onRemove={() => {
              void handleRemoveProfileImage();
            }}
          />

          <EventForm
            initialValues={initialValues}
            onSubmit={handleSubmit}
            submitLabel="Save Event"
            submitting={actionBusy}
          />
        </View>
      )}
    </Page>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    content: {
      gap: spacing.lg,
    },
  });
}
