import type { EventType } from '../features/events/domain/types';

export type Language = 'en' | 'my';

export function translator(language: Language) {
  return (english: string, burmese: string) => language === 'my' ? burmese : english;
}

export function eventLabel(type: EventType, language: Language) {
  const t = translator(language);
  if (type === 'birthday') return t('Birthday', 'မွေးနေ့');
  if (type === 'anniversary') return t('Anniversary', 'နှစ်ပတ်လည်');
  return t('Custom', 'အခြား');
}

export function dayOffset(days: number, language: Language) {
  const t = translator(language);
  return days === 0
    ? t('Same day', 'ထိုနေ့တွင်')
    : t(`${days} day${days === 1 ? '' : 's'} before`, `${days} ရက်အလို`);
}

export function countdown(days: number, language: Language) {
  const t = translator(language);
  if (days === 0) return t('Today', 'ယနေ့');
  if (days === 1) return t('Tomorrow', 'မနက်ဖြန်');
  return t(`${days} days left`, `${days} ရက်လို`);
}

const months = [
  'ဇန်နဝါရီ', 'ဖေဖော်ဝါရီ', 'မတ်', 'ဧပြီ', 'မေ', 'ဇွန်',
  'ဇူလိုင်', 'ဩဂုတ်', 'စက်တင်ဘာ', 'အောက်တိုဘာ', 'နိုဝင်ဘာ', 'ဒီဇင်ဘာ',
];

export function monthName(date: Date, language: Language) {
  return language === 'my'
    ? months[date.getMonth()]
    : date.toLocaleString('en-US', { month: 'long' });
}

export function localDay(date: Date, language: Language, includeYear = true) {
  if (language === 'my') {
    const year = includeYear ? `၊ ${date.getFullYear()}` : '';
    return `${monthName(date, language)} ${date.getDate()}${year}`;
  }
  return date.toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: includeYear ? 'numeric' : undefined,
  });
}
