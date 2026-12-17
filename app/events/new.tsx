import { useLanguage } from '../../src/i18n/provider';
import { useCallback, useEffect, useState } from 'react';

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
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
import { isValidDateOnly } from '../../src/lib/dates/date-only';
import { createId } from '../../src/lib/ids';
import { spacing } from '../../src/theme/tokens';

export default function NewEventScreen() {
  const db = useSQLiteContext();
  const { date } = useLocalSearchParams<{ date?: string }>();
  const anchorDate = typeof date === 'string' && isValidDateOnly(date) ? date : '';
  const { t } = useLanguage();
  const [draftMediaId] = useState(() => createId('event_draft_media'));
  const [initialValues, setInitialValues] = useState<EventFormValues>(getDefaultEventFormValues());
  const [profileImageUri, setProfileImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [mediaAction, setMediaAction] = useState<null | 'profile_pick' | 'profile_remove'>(null);

  useEffect(() => {
    return () => {
      clearAllStoredEventImages(draftMediaId);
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
            setInitialValues({ ...getDefaultEventFormValues(settings), anchorDate });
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
    }, [db, anchorDate])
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
      Alert.alert(t("Unable to update photo", "ပုံတင်မရပါ"), t("Try picking a different image file.", "တခြားပုံတစ်ပုံ ရွေးကြည့်ပါ။"));
    } finally {
      setMediaAction(null);
    }
  }

  async function handleRemoveProfileImage() {
    setMediaAction('profile_remove');
    try {
      clearStoredProfileImage(draftMediaId);
      setProfileImageUri(null);
    } catch (error) {
      console.error(error);
      Alert.alert(t("Unable to remove photo", "ပုံဖျက်မရပါ"), t("The selected image could not be cleared.", "ရွေးထားတဲ့ပုံကို မဖျက်နိုင်ပါ။"));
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
          const nextImageUri = moveStoredProfileImageToEvent(draftMediaId, result.eventId);
          if (nextImageUri) {
            await updateEventProfileImage(db, result.eventId, nextImageUri);
          } else {
            photoNotice =
              t("The event was saved, but the selected profile photo could not be attached. You can upload it later from Edit Event.", "မှတ်တမ်းသိမ်းပြီးပါပြီ။ ပုံထည့်မရလို့ နောက်မှ ပြန်ထည့်နိုင်ပါတယ်။");
          }
        } catch (error) {
          console.error(error);
          photoNotice =
            t("The event was saved, but the selected profile photo could not be attached. You can upload it later from Edit Event.", "မှတ်တမ်းသိမ်းပြီးပါပြီ။ ပုံထည့်မရလို့ နောက်မှ ပြန်ထည့်နိုင်ပါတယ်။");
        } finally {
          clearAllStoredEventImages(draftMediaId);
        }
      }

      const notices: string[] = [];
      if (values.remindersEnabled && result.permissionStatus !== 'granted') {
        notices.push(
          t("The event was saved, but notification permission was not granted. You can enable reminders later from system settings.", "မှတ်တမ်းသိမ်းပြီးပါပြီ။ သတိပေးချက်ရဖို့ ဖုန်းဆက်တင်မှာ အသိပေးခွင့် ဖွင့်ပါ။")
        );
      }

      if (photoNotice) {
        notices.push(photoNotice);
      }

      if (notices.length > 0) {
        Alert.alert(t("Event saved", "သိမ်းပြီးပါပြီ"), notices.join('\n\n'), [
          {
            text: t("OK", "ကောင်းပြီ"),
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
      title={t("Add Event", "မှတ်တမ်းအသစ်")}
      subtitle={t("Keep a birthday, anniversary or important date on this device.", "မွေးနေ့၊ နှစ်ပတ်လည်နဲ့ အရေးကြီးရက်တွေကို ဒီဖုန်းမှာ သိမ်းထားပါ။")}
    >
      {loading ? (
        <SectionCard
          eyebrow={t("Loading", "ဖွင့်နေသည်")}
          title={t("Preparing event form", "ပြင်ဆင်နေသည်")}
          description={t("Loading reminder preferences.", "သတိပေးချိန်တွေ ဖွင့်နေပါတယ်။")}
        />
      ) : (
        <View style={styles.content}>
          <EventProfilePhotoSection
            actionBusy={actionBusy}
            imageUri={profileImageUri}
            label={initialValues.title || t("New Event", "မှတ်တမ်းအသစ်")}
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
            submitLabel={t("Save Event", "သိမ်းမည်")}
            submitting={actionBusy}
          />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
});
