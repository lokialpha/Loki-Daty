import { useCallback, useState } from 'react';

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, StyleSheet, View } from 'react-native';

import { Page } from '../../../src/components/page';
import { isReleasedSQLiteHandleError } from '../../../src/db/errors';
import { EventForm } from '../../../src/features/events/components/event-form';
import { EventProfilePhotoSection } from '../../../src/features/events/components/event-profile-photo-section';
import { SectionCard } from '../../../src/components/section-card';
import {
  getEventDetail,
  getEventFormValues,
  getDefaultEventFormValues,
  updateEventProfileImage,
  updateEventFromForm,
} from '../../../src/features/events/data/service';
import type {
  EventFormData,
  EventFormValues,
} from '../../../src/features/events/domain/types';
import {
  clearStoredProfileImage,
  pickAndStoreProfileImageAsync,
} from '../../../src/features/events/lib/media';
import { useTheme } from '../../../src/theme/provider';
import { spacing, type ThemeColors } from '../../../src/theme/tokens';

export default function EditEventScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const { eventId } = useLocalSearchParams<{ eventId?: string | string[] }>();
  const resolvedEventId = Array.isArray(eventId) ? eventId[0] : eventId;
  const [initialValues, setInitialValues] = useState<EventFormValues>(getDefaultEventFormValues());
  const [profileImageUri, setProfileImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [mediaAction, setMediaAction] = useState<null | 'profile_pick' | 'profile_remove'>(null);

  useFocusEffect(
    useCallback(() => {
      if (!resolvedEventId) {
        setLoading(false);
        return;
      }

      const eventId = resolvedEventId;
      let active = true;
      async function load() {
        try {
          setLoading(true);
          const [values, detail] = await Promise.all([
            getEventFormValues(db, eventId),
            getEventDetail(db, eventId),
          ]);
          if (active) {
            if (values && detail) {
              setInitialValues(values);
              setProfileImageUri(detail.event.profileImageUri);
              setMissing(false);
            } else {
              setProfileImageUri(null);
              setMissing(true);
            }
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
    }, [db, resolvedEventId])
  );

  async function handlePickProfileImage() {
    if (!resolvedEventId) {
      return;
    }

    setMediaAction('profile_pick');
    try {
      const nextImageUri = await pickAndStoreProfileImageAsync(resolvedEventId);
      if (!nextImageUri) {
        return;
      }

      const nextDetail = await updateEventProfileImage(db, resolvedEventId, nextImageUri);

      if (nextDetail) {
        setProfileImageUri(nextDetail.event.profileImageUri);
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Unable to update photo', 'Try picking a different image file.');
    } finally {
      setMediaAction(null);
    }
  }

  async function handleRemoveProfileImage() {
    if (!resolvedEventId) {
      return;
    }

    setMediaAction('profile_remove');
    try {
      await clearStoredProfileImage(resolvedEventId);

      const nextDetail = await updateEventProfileImage(db, resolvedEventId, null);

      if (nextDetail) {
        setProfileImageUri(nextDetail.event.profileImageUri);
      }
    } catch (error) {
      console.error(error);
      Alert.alert('Unable to remove photo', 'The saved image could not be cleared.');
    } finally {
      setMediaAction(null);
    }
  }

  async function handleSubmit(values: EventFormData) {
    if (!resolvedEventId) {
      return;
    }

    setSubmitting(true);
    try {
      const result = await updateEventFromForm(db, resolvedEventId, values);
      if (!result) {
        return;
      }

      if (values.remindersEnabled && result.permissionStatus !== 'granted') {
        Alert.alert(
          'Reminders not scheduled',
          'The event was updated, but notification permission was not granted. The saved reminder presets remain in the database.'
        );
      }
      router.replace(`/events/${result.eventId}`);
    } finally {
      setSubmitting(false);
    }
  }

  if (!resolvedEventId) {
    return (
      <Page title="Edit Event" subtitle="This event route is missing its identifier.">
        <SectionCard
          eyebrow="Missing"
          title="Event id is required"
          description="Open this screen from an existing event detail route."
        />
      </Page>
    );
  }

  if (!loading && missing) {
    return (
      <Page title="Edit Event" subtitle="The requested event could not be found.">
        <SectionCard
          eyebrow="Missing"
          title="Event not found"
          description="This record may have been deleted before you opened the edit flow."
        />
      </Page>
    );
  }

  const actionBusy = submitting || mediaAction !== null;

  return (
    <Page
      title="Edit Event"
      subtitle="Update the saved record and resync local reminders if needed."
    >
      {loading ? (
        <SectionCard
          eyebrow="Loading"
          title="Loading saved event"
          description="The saved values are being read from SQLite."
        />
      ) : (
        <View style={styles.content}>
          <EventProfilePhotoSection
            actionBusy={actionBusy}
            imageUri={profileImageUri}
            label={initialValues.title || 'Event'}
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
            submitLabel="Update Event"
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
