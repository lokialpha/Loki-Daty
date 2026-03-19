import type {
  ReminderPreset,
  ReminderPresetDraft,
} from '../../features/events/domain/types';
import { DEFAULT_REMINDER_PRESETS } from './defaults';

const TIME_LOCAL_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function getFallbackPresets(): ReminderPreset[] {
  return DEFAULT_REMINDER_PRESETS.map((preset) => ({
    daysBefore: preset.daysBefore,
    timeLocal: preset.timeLocal,
    sortOrder: preset.sortOrder,
  }));
}

export function createReminderPresetDrafts(presets: ReminderPreset[]): ReminderPresetDraft[] {
  return normalizeReminderPresets(presets).map((preset) => ({
    daysBefore: String(preset.daysBefore),
    timeLocal: preset.timeLocal,
  }));
}

export function isValidReminderTimeLocal(value: string) {
  return TIME_LOCAL_REGEX.test(value);
}

export function formatReminderPreset(preset: ReminderPreset) {
  return `${preset.daysBefore} day${preset.daysBefore === 1 ? '' : 's'} before at ${preset.timeLocal}`;
}

export function normalizeReminderPresets(presets: ReminderPreset[]): ReminderPreset[] {
  const normalized = presets
    .filter(
      (preset) =>
        Number.isInteger(preset.daysBefore) &&
        preset.daysBefore >= 0 &&
        preset.daysBefore <= 365 &&
        isValidReminderTimeLocal(preset.timeLocal)
    )
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((preset, index) => ({
      daysBefore: preset.daysBefore,
      timeLocal: preset.timeLocal,
      sortOrder: index,
    }));

  return normalized.length > 0 ? normalized : getFallbackPresets();
}

export function parseReminderPresetDrafts(
  drafts: ReminderPresetDraft[],
  options: {
    requireAtLeastOne?: boolean;
  } = {}
): { success: true; value: ReminderPreset[] } | {
  success: false;
  error: string;
  field?: {
    index: number;
    key: keyof ReminderPresetDraft;
  };
} {
  if (options.requireAtLeastOne && drafts.length === 0) {
    return {
      success: false,
      error: 'Add at least one reminder preset or turn reminders off.',
    };
  }

  const parsedPresets: ReminderPreset[] = [];

  for (let index = 0; index < drafts.length; index += 1) {
    const draft = drafts[index];
    const daysBeforeRaw = draft.daysBefore.trim();
    const timeLocal = draft.timeLocal.trim();
    const label = `Reminder ${index + 1}`;

    if (!/^\d+$/.test(daysBeforeRaw)) {
      return {
        success: false,
        error: `${label} needs a whole number of days before the event.`,
        field: {
          index,
          key: 'daysBefore',
        },
      };
    }

    const daysBefore = Number.parseInt(daysBeforeRaw, 10);
    if (daysBefore < 0 || daysBefore > 365) {
      return {
        success: false,
        error: `${label} must be between 0 and 365 days before the event.`,
        field: {
          index,
          key: 'daysBefore',
        },
      };
    }

    if (!isValidReminderTimeLocal(timeLocal)) {
      return {
        success: false,
        error: `${label} time must use 24-hour HH:MM format.`,
        field: {
          index,
          key: 'timeLocal',
        },
      };
    }

    parsedPresets.push({
      daysBefore,
      timeLocal,
      sortOrder: index,
    });
  }

  return {
    success: true,
    value: parsedPresets,
  };
}

export function parseReminderPresets(value: string | null | undefined): ReminderPreset[] {
  if (!value) {
    return getFallbackPresets();
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) {
      return getFallbackPresets();
    }

    const candidatePresets = parsed.map((item, index) => {
      if (!item || typeof item !== 'object') {
        return null;
      }

      const candidate = item as Partial<ReminderPreset>;
      if (
        typeof candidate.daysBefore !== 'number' ||
        typeof candidate.timeLocal !== 'string'
      ) {
        return null;
      }

      return {
        daysBefore: candidate.daysBefore,
        timeLocal: candidate.timeLocal,
        sortOrder:
          typeof candidate.sortOrder === 'number' && Number.isInteger(candidate.sortOrder)
            ? candidate.sortOrder
            : index,
      };
    });

    return normalizeReminderPresets(
      candidatePresets.filter((preset): preset is ReminderPreset => preset !== null)
    );
  } catch {
    return getFallbackPresets();
  }
}

export function serializeReminderPresets(presets: ReminderPreset[]) {
  return JSON.stringify(normalizeReminderPresets(presets));
}
