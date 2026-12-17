import { translator, type Language } from '../../../i18n/format';
import type { EventComputedValues, EventType } from '../domain/types';

export function celebrationLabel(metrics: EventComputedValues, type: EventType, language: Language) {
  const t = translator(language);
  if (metrics.daysUntil !== 0) return null;
  if (type === 'birthday') return metrics.turningAge
    ? t(`Happy birthday · Age ${metrics.turningAge}`, `ပျော်ရွှင်စရာ မွေးနေ့ · အသက် ${metrics.turningAge} နှစ်`)
    : t('Happy birthday', 'ပျော်ရွှင်စရာ မွေးနေ့');
  if (type === 'anniversary') {
    const years = metrics.anniversaryYearCount;
    const months = metrics.anniversaryMonthCount;
    if (years) return t(`${years} year${years === 1 ? '' : 's'} together`, `${years} နှစ်ပြည့်`);
    if (months) return t(`${months} month${months === 1 ? '' : 's'} together`, `${months} လပြည့်`);
    return t('Happy anniversary', 'ပျော်ရွှင်စရာ နှစ်ပတ်လည်');
  }
  return t('The day is here!', 'စောင့်မျှော်တဲ့နေ့ ရောက်ပြီ။');
}

export const formats = {
  square: { width: 1080, height: 1080 },
  portrait: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
} as const;
export type Format = keyof typeof formats;
export type Frame = { width: number; height: number };
export type Crop = { x: number; y: number; zoom: number };
export type Photo = { uri: string; ratio: number; crop: Crop };

export const centered: Crop = { x: 0.5, y: 0.5, zoom: 1 };

export function cardFrame(width: number, format: Format): Frame {
  return { width, height: width * formats[format].height / formats[format].width };
}

// A focal position from 0 to 1 pans over only the overflow, never exposing an edge.
export function moveCrop(photo: Photo, frame: Frame, dx: number, dy: number): Crop {
  const { crop, ratio } = photo;
  const overflowX = Math.max(frame.width, frame.height * ratio) * crop.zoom - frame.width;
  const overflowY = Math.max(frame.height, frame.width / ratio) * crop.zoom - frame.height;
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  return {
    x: overflowX > 0.01 ? clamp(crop.x - dx / overflowX) : crop.x,
    y: overflowY > 0.01 ? clamp(crop.y - dy / overflowY) : crop.y,
    zoom: crop.zoom,
  };
}

export function suggestedCaptions(type: EventType, language: Language) {
  const t = translator(language);
  switch (type) {
    case 'anniversary': return [
      t('My favorite days are the ones with you.', 'မင်းနဲ့အတူရှိတဲ့နေ့တိုင်းကို ချစ်တယ်။'),
      t('Another chapter, still us.', 'နောက်တစ်ခန်းမှာလည်း တို့နှစ်ယောက်ပဲ။'),
    ];
    case 'birthday': return [
      t('Make a wish. I’ll bring the cake!', 'ဆုတောင်းထားနော်။ ကိတ်မုန့် ယူလာမယ်။'),
      t('Here’s to your next trip around the sun.', 'နောက်တစ်နှစ်လုံး ပျော်ရွှင်ပါစေ။'),
    ];
    case 'custom': return [
      t('A moment worth waiting for.', 'စောင့်မျှော်ရကျိုးနပ်မယ့် အချိန်လေး။'),
      t('Save this date for me.', 'ဒီနေ့လေးကို မှတ်ထားပေးပါ။'),
    ];
  }
}

export type Layout = 'framed' | 'cover' | 'collage';
export type Slot = Frame & { left: number; top: number; round?: boolean };

// Use the same geometry for the editor and the exported card, including the three different crops.
export function photoSlots(type: EventType, layout: Layout, frame: Frame): Slot[] {
  const { width: w, height: h } = frame;
  const u = w / 360;
  const top = 42 * u;
  const height = h - 192 * u;
  if (layout === 'cover') return [{ left: 0, top: 0, ...frame }];
  if (layout === 'framed') {
    if (type === 'birthday') {
      const size = Math.min(258 * u, height);
      return [{ left: (w - size) / 2, top: top + (height - size) / 2, width: size, height: size, round: true }];
    }
    return [{ left: 30 * u, top, width: w - 60 * u, height }];
  }
  const gap = 6 * u;
  const left = 18 * u;
  const inner = w - 2 * left;
  if (type === 'anniversary') {
    const wide = inner * 0.58;
    const small = { width: inner - wide - gap, height: (height - gap) / 2, left: left + wide + gap };
    return [{ left, top, width: wide, height }, { ...small, top }, { ...small, top: top + small.height + gap }];
  }
  const strip = type === 'birthday';
  const width = (inner - gap * 2) / 3;
  return [0, 1, 2].map((i) => ({
    width, left: left + (width + gap) * i,
    top: top + (strip ? 12 : i === 1 ? 0 : 14) * u,
    height: height - (strip ? 24 : i === 1 ? 0 : 28) * u,
  }));
}
