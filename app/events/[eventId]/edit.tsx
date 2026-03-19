import { useCallback, useState } from 'react';

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert } from 'react-native';

import { Page } from '../../../src/components/page';
import { isReleasedSQLiteHandleError } from '../../../src/db/errors';
import { EventForm } from '../../../src/features/events/components/event-form';
import { SectionCard } from '../../../src/components/section-card';
import {
  getEventFormValues,
  getDefaultEventFormValues,
  updateEventFromForm,
} from '../../../src/features/events/data/service';
import type {
  EventFormData,
  EventFormValues,
} from '../../../src/features/events/domain/types';

export default function EditEventScreen() {
  const db = useSQLiteContext();
  const { eventId } = useLocalSearchParams<{ eventId?: string | string[] }>();
  const resolvedEventId = Array.isArray(eventId) ? eventId[0] : eventId;
  const [initialValues, setInitialValues] = useState<EventFormValues>(getDefaultEventFormValues());
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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
          const values = await getEventFormValues(db, eventId);
          if (active) {
            if (values) {
              setInitialValues(values);
              setMissing(false);
            } else {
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
        <EventForm
          initialValues={initialValues}
          onSubmit={handleSubmit}
          submitLabel="Update Event"
          submitting={submitting}
        />
      )}
    </Page>
  );
}
