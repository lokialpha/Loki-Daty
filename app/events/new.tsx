import { useCallback, useState } from 'react';

import { router, useFocusEffect } from 'expo-router';
import { Alert } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { Page } from '../../src/components/page';
import { SectionCard } from '../../src/components/section-card';
import { isReleasedSQLiteHandleError } from '../../src/db/errors';
import { EventForm } from '../../src/features/events/components/event-form';
import {
  createEventFromForm,
  getDefaultEventFormValues,
  getSettingsSnapshot,
} from '../../src/features/events/data/service';
import type {
  EventFormData,
  EventFormValues,
} from '../../src/features/events/domain/types';

export default function NewEventScreen() {
  const db = useSQLiteContext();
  const [initialValues, setInitialValues] = useState<EventFormValues>(getDefaultEventFormValues());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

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

  async function handleSubmit(values: EventFormData) {
    setSubmitting(true);
    try {
      const result = await createEventFromForm(db, values);
      if (values.remindersEnabled && result.permissionStatus !== 'granted') {
        Alert.alert(
          'Reminders not scheduled',
          'The event was saved, but notification permission was not granted. You can enable reminders later from system settings.'
        );
      }
      router.replace(`/events/${result.eventId}`);
    } finally {
      setSubmitting(false);
    }
  }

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
        <EventForm
          initialValues={initialValues}
          onSubmit={handleSubmit}
          submitLabel="Save Event"
          submitting={submitting}
        />
      )}
    </Page>
  );
}
