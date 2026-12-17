import { useLanguage } from '../../../src/i18n/provider';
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
import { spacing } from '../../../src/theme/tokens';

export default function EditEventScreen() {
  const db = useSQLiteContext();
  const { t } = useLanguage();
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
      Alert.alert(t("Unable to update photo", "ပုံတင်မရပါ"), t("Try picking a different image file.", "တခြားပုံတစ်ပုံ ရွေးကြည့်ပါ။"));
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
      clearStoredProfileImage(resolvedEventId);

      const nextDetail = await updateEventProfileImage(db, resolvedEventId, null);

      if (nextDetail) {
        setProfileImageUri(nextDetail.event.profileImageUri);
      }
    } catch (error) {
      console.error(error);
      Alert.alert(t("Unable to remove photo", "ပုံဖျက်မရပါ"), t("The saved image could not be cleared.", "သိမ်းထားတဲ့ပုံကို မဖျက်နိုင်ပါ။"));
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
          t("Reminders not scheduled", "သတိပေးချိန် မစီစဉ်နိုင်ပါ"),
          t("The event was updated, but notification permission was not granted. The saved reminder presets remain in the database.", "ပြင်ဆင်ပြီးပါပြီ။ သတိပေးချိန်တွေ သိမ်းထားပါတယ်။ အသိပေးခွင့် ဖွင့်ပေးပါ။")
        );
      }
      router.replace(`/events/${result.eventId}`);
    } finally {
      setSubmitting(false);
    }
  }

  if (!resolvedEventId) {
    return (
      <Page title={t("Edit Event", "မှတ်တမ်းပြင်ရန်")} subtitle={t("Missing event link.", "မှတ်တမ်းလင့်ခ် မပြည့်စုံပါ။")}>
        <SectionCard
          eyebrow={t("Missing", "မရှိပါ")}
          title={t("Event id is required", "မှတ်တမ်းကို ရွေးပါ")}
          description={t("Choose a date from Events.", "မှတ်တမ်းထဲက ရက်တစ်ရက် ရွေးပါ။")}
        />
      </Page>
    );
  }

  if (!loading && missing) {
    return (
      <Page title={t("Edit Event", "မှတ်တမ်းပြင်ရန်")} subtitle={t("The requested event could not be found.", "မှတ်တမ်းရှာမတွေ့ပါ။")}>
        <SectionCard
          eyebrow={t("Missing", "မရှိပါ")}
          title={t("Event not found", "မှတ်တမ်းမရှိပါ")}
          description={t("This record may have been deleted before you opened the edit flow.", "ဒီမှတ်တမ်းကို ဖျက်ပြီးသား ဖြစ်နိုင်ပါတယ်။")}
        />
      </Page>
    );
  }

  const actionBusy = submitting || mediaAction !== null;

  return (
    <Page
      title={t("Edit Event", "မှတ်တမ်းပြင်ရန်")}
      subtitle={t("Edit this date and its reminders.", "ရက်စွဲနဲ့ သတိပေးချိန်တွေ ပြင်နိုင်ပါတယ်။")}
    >
      {loading ? (
        <SectionCard
          eyebrow={t("Loading", "ဖွင့်နေသည်")}
          title={t("Loading saved event", "မှတ်တမ်းဖွင့်နေသည်")}
          description={t("Loading details.", "အသေးစိတ်ကို ဖွင့်နေပါတယ်။")}
        />
      ) : (
        <View style={styles.content}>
          <EventProfilePhotoSection
            actionBusy={actionBusy}
            imageUri={profileImageUri}
            label={initialValues.title || t("Event", "မှတ်တမ်း")}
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
            submitLabel={t("Update Event", "ပြင်ဆင်ချက်သိမ်းမည်")}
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
