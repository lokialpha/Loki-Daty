import type { Language } from '../../../i18n/format';
import type {
  EventComputedValues,
  EventRecord,
} from '../domain/types';

type GreetingVariableKey =
  | 'name'
  | 'relation'
  | 'ageOrdinal'
  | 'anniversaryYearsOrdinal'
  | 'anniversaryMonthsOrdinal';

type GreetingTemplate = {
  id: string;
  text: string;
  required: GreetingVariableKey[];
};

type GreetingVariables = Record<GreetingVariableKey, string | null>;

export type GreetingSource = Pick<
  EventRecord,
  'id' | 'title' | 'relation' | 'type' | 'recurrence'
> & {
  computed: Pick<
    EventComputedValues,
    'turningAge' | 'anniversaryYearCount' | 'anniversaryMonthCount'
  >;
};

export type OfflineGreetingDraft = {
  message: string;
  subjectLabel: string | null;
  templateId: string;
  usesFallback: boolean;
};

const NO_EVENT_TEMPLATES: GreetingTemplate[] = [
  {
    id: 'fallback-generic-1',
    text: 'Wishing you a thoughtful day and a moment worth remembering.',
    required: [],
  },
  {
    id: 'fallback-generic-2',
    text: 'Hope today brings a little extra warmth, ease, and good news.',
    required: [],
  },
];

const BIRTHDAY_TEMPLATES: GreetingTemplate[] = [
  {
    id: 'birthday-relation-age-1',
    text: 'Happy {ageOrdinal} Birthday to my {relation}, {name}! Hope the day feels warm, easy, and full of good surprises.',
    required: ['name', 'relation', 'ageOrdinal'],
  },
  {
    id: 'birthday-age-1',
    text: 'Happy {ageOrdinal} Birthday, {name}! Hope this next chapter starts with a lot of joy.',
    required: ['name', 'ageOrdinal'],
  },
  {
    id: 'birthday-relation-1',
    text: 'Wishing my {relation}, {name}, the happiest birthday today.',
    required: ['name', 'relation'],
  },
  {
    id: 'birthday-name-1',
    text: 'Happy Birthday, {name}! Hope your day feels special from start to finish.',
    required: ['name'],
  },
];

const ANNIVERSARY_TEMPLATES: GreetingTemplate[] = [
  {
    id: 'anniversary-years-relation-1',
    text: 'Happy {anniversaryYearsOrdinal} Anniversary to my {relation}, {name}! Wishing you a day worth remembering.',
    required: ['name', 'relation', 'anniversaryYearsOrdinal'],
  },
  {
    id: 'anniversary-years-1',
    text: "Happy {anniversaryYearsOrdinal} Anniversary, {name}! Here's to everything that got you here and everything ahead.",
    required: ['name', 'anniversaryYearsOrdinal'],
  },
  {
    id: 'anniversary-months-1',
    text: 'Happy {anniversaryMonthsOrdinal} month anniversary, {name}! Hope the day feels meaningful and memorable.',
    required: ['name', 'anniversaryMonthsOrdinal'],
  },
  {
    id: 'anniversary-relation-1',
    text: 'Happy Anniversary, {name}! Sending extra love to my {relation} today.',
    required: ['name', 'relation'],
  },
  {
    id: 'anniversary-name-1',
    text: 'Happy Anniversary, {name}! Hope the day feels meaningful and joyful.',
    required: ['name'],
  },
];

const CUSTOM_TEMPLATES: GreetingTemplate[] = [
  {
    id: 'custom-relation-1',
    text: 'Thinking of my {relation} today. Hope {name} goes smoothly and gives you something good to remember.',
    required: ['name', 'relation'],
  },
  {
    id: 'custom-name-1',
    text: 'Wishing you the best with {name} today. Hope it all goes smoothly.',
    required: ['name'],
  },
  {
    id: 'custom-name-2',
    text: 'Sending good energy for {name} today. Hope everything lands the way you need it to.',
    required: ['name'],
  },
];

export function replaceTemplateVariables(template: string, variables: GreetingVariables) {
  return template.replace(/\{(\w+)\}/g, (_, key: GreetingVariableKey) => variables[key] ?? '');
}

export function createOfflineGreetingDraft(
  source: GreetingSource | null | undefined,
  language: Language = 'en'
): OfflineGreetingDraft {
  if (!source) {
    const template = pickTemplate(NO_EVENT_TEMPLATES, 'no-event');

    return {
      message: template.text,
      subjectLabel: null,
      templateId: template.id,
      usesFallback: true,
    };
  }

  const subjectLabel = deriveSubjectLabel(source.title, source.type);
  if (language === 'my') {
    const wish = source.type === 'birthday'
      ? 'ပျော်ရွှင်စရာ မွေးနေ့လေး ဖြစ်ပါစေ။ လိုရာဆန္ဒတွေ ပြည့်ဝပါစေ။'
      : source.type === 'anniversary'
        ? 'ပျော်ရွှင်စရာ အမှတ်တရနေ့လေး ဖြစ်ပါစေ။ ချစ်ခြင်းမေတ္တာတွေနဲ့ အမြဲပြည့်စုံပါစေ။'
        : 'ဒီနေ့မှာ အရာရာ အဆင်ပြေချောမွေ့ပါစေ။';
    return { message: `${subjectLabel} ရေ၊ ${wish}`, subjectLabel, templateId: source.type + '-my', usesFallback: false };
  }
  const variables = buildGreetingVariables(source, subjectLabel);
  const templateGroups =
    source.type === 'birthday'
      ? BIRTHDAY_TEMPLATES
      : source.type === 'anniversary'
        ? ANNIVERSARY_TEMPLATES
        : CUSTOM_TEMPLATES;
  const eligibleTemplates = templateGroups.filter((template) =>
    template.required.every((key) => Boolean(variables[key]))
  );
  const richestRequirementCount = Math.max(
    ...eligibleTemplates.map((template) => template.required.length)
  );
  const preferredTemplates = eligibleTemplates.filter(
    (template) => template.required.length === richestRequirementCount
  );
  const template = pickTemplate(preferredTemplates, buildTemplateSeed(source, subjectLabel));

  return {
    message: replaceTemplateVariables(template.text, variables),
    subjectLabel,
    templateId: template.id,
    usesFallback: false,
  };
}

function buildGreetingVariables(
  source: GreetingSource,
  subjectLabel: string
): GreetingVariables {
  return {
    name: subjectLabel,
    relation: source.relation?.trim() || null,
    ageOrdinal: toOrdinalLabel(source.computed.turningAge),
    anniversaryYearsOrdinal: toOrdinalLabel(source.computed.anniversaryYearCount),
    anniversaryMonthsOrdinal: toOrdinalLabel(source.computed.anniversaryMonthCount),
  };
}

function deriveSubjectLabel(title: string, type: GreetingSource['type']) {
  const normalizedTitle = title.trim().replace(/\s+/g, ' ');

  if (!normalizedTitle) {
    return 'your special day';
  }

  if (type === 'birthday') {
    return normalizedTitle
      .replace(/^birthday\s+/i, '')
      .replace(/\s+birthday$/i, '')
      .trim() || normalizedTitle;
  }

  if (type === 'anniversary') {
    return normalizedTitle
      .replace(/^anniversary\s+/i, '')
      .replace(/\s+anniversary$/i, '')
      .trim() || normalizedTitle;
  }

  return normalizedTitle;
}

function toOrdinalLabel(value: number | null) {
  if (value === null || value <= 0) {
    return null;
  }

  const remainderHundred = value % 100;
  if (remainderHundred >= 11 && remainderHundred <= 13) {
    return `${value}th`;
  }

  const remainderTen = value % 10;
  if (remainderTen === 1) {
    return `${value}st`;
  }

  if (remainderTen === 2) {
    return `${value}nd`;
  }

  if (remainderTen === 3) {
    return `${value}rd`;
  }

  return `${value}th`;
}

function buildTemplateSeed(source: GreetingSource, subjectLabel: string) {
  return [
    source.id,
    source.type,
    source.relation ?? '',
    subjectLabel,
    source.computed.turningAge ?? '',
    source.computed.anniversaryYearCount ?? '',
    source.computed.anniversaryMonthCount ?? '',
  ].join(':');
}

function pickTemplate(templates: GreetingTemplate[], seed: string) {
  const index = hashString(seed) % templates.length;
  return templates[index] ?? templates[0];
}

function hashString(value: string) {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }

  return hash;
}
