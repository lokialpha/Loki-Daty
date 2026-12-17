import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRef, useState, type ComponentProps } from 'react';
import { Modal, PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLanguage } from '../../../i18n/provider';
import { useTheme } from '../../../theme/provider';
import { centered, moveCrop, type Crop, type Frame, type Photo } from '../lib/card-studio';

export function CroppedImage({ photo, onDisplay, onError }: {
  photo: Photo; onDisplay?: () => void; onError?: () => void;
}) {
  const { x, y, zoom } = photo.crop;
  return (
    <Image source={{ uri: photo.uri }} contentFit="cover" transition={0}
      onDisplay={onDisplay} onError={onError}
      contentPosition={{ left: `${x * 100}%`, top: `${y * 100}%` }}
      style={{ position: 'absolute', width: `${100 * zoom}%`, height: `${100 * zoom}%`,
        left: `${(1 - zoom) * x * 100}%`, top: `${(1 - zoom) * y * 100}%` }} />
  );
}

export function CropEditor({ photo, frame, round, onCancel, onSave }: {
  photo: Photo; frame: Frame; round: boolean; onCancel: () => void; onSave: (crop: Crop) => void;
}) {
  const { width, height } = useWindowDimensions();
  const { colors } = useTheme();
  const { t } = useLanguage();
  const scale = Math.min((width - 48) / frame.width, Math.max(100, height - 340) / frame.height);
  const box = { width: frame.width * scale, height: frame.height * scale };
  const [crop, setCrop] = useState(photo.crop);
  const start = useRef(crop);
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { start.current = crop; },
    onPanResponderMove: (_, gesture) => {
      setCrop(moveCrop({ ...photo, crop: start.current }, box, gesture.dx, gesture.dy));
    },
  });
  function action(icon: ComponentProps<typeof Ionicons>['name'], label: string, onPress: () => void) {
    return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={[styles.button, { backgroundColor: colors.surfaceAlt }]}>
      <Ionicons name={icon} color={colors.textPrimary} size={22} />
    </Pressable>;
  }

  return (
    <Modal animationType="fade" onRequestClose={onCancel}>
      <SafeAreaView style={[styles.canvas, { backgroundColor: colors.background }]}>
        <View style={styles.bar}>
          {action('close', t('Cancel', 'မလုပ်တော့ပါ'), onCancel)}
          <Text style={[styles.title, { color: colors.textPrimary }]}>{t('Crop photo', 'ပုံဖြတ်ရန်')}</Text>
          {action('checkmark', t('Apply crop', 'အတည်ပြုရန်'), () => onSave(crop))}
        </View>
        <View style={styles.workspace}>
          <View {...responder.panHandlers} style={[styles.clip, box, { borderRadius: round ? box.width / 2 : 0 }]}>
            <CroppedImage photo={{ ...photo, crop }} />
            {[1, 2].map((n) => <View pointerEvents="none" key={n} style={StyleSheet.absoluteFill}>
              <View style={[styles.guide, { left: box.width * n / 3, height: '100%', width: 1 }]} />
              <View style={[styles.guide, { top: box.height * n / 3, width: '100%', height: 1 }]} />
            </View>)}
          </View>
        </View>
        <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>
          {t('Drag to position your photo', 'ပုံကို ဖိဆွဲပြီး နေရာရွှေ့ပါ')}
        </Text>
        <View style={styles.controls}>
          {action('remove', t('Zoom out', 'ချုံ့ရန်'), () => setCrop({ ...crop, zoom: Math.max(1, crop.zoom - 0.25) }))}
          <Text style={[styles.zoom, { color: colors.textPrimary }]}>{Math.round(crop.zoom * 100)}%</Text>
          {action('add', t('Zoom in', 'ချဲ့ရန်'), () => setCrop({ ...crop, zoom: Math.min(3, crop.zoom + 0.25) }))}
          {action('refresh-outline', t('Reset crop', 'မူလအတိုင်း'), () => setCrop(centered))}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  canvas: { flex: 1, padding: 18, gap: 18 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontWeight: '800', fontSize: 19 },
  workspace: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  clip: { overflow: 'hidden', backgroundColor: '#151818' },
  guide: { position: 'absolute', backgroundColor: '#FFFFFF66' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: 'center' },
  zoom: { fontWeight: '700', fontSize: 16, fontVariant: ['tabular-nums'] },
  button: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
