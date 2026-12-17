import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useLanguage } from '../../../i18n/provider';
import { useTheme } from '../../../theme/provider';

export type ExportAction = 'share' | 'save';

export function CardExportActions({ busy, ready, onExport }: {
  busy: boolean; ready: boolean; onExport: (action: ExportAction) => void;
}) {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const disabled = busy || !ready;

  return (
    <View style={styles.row}>
      {(['save', 'share'] as const).map((action) => {
        const save = action === 'save';
        const ink = save ? colors.accent : colors.accentText;
        return (
          <Pressable key={action} accessibilityRole="button" disabled={disabled} onPress={() => onExport(action)}
            style={({ pressed }) => [styles.button, {
              backgroundColor: save ? colors.surfaceAlt : colors.accent,
              opacity: disabled || pressed ? 0.55 : 1,
            }]}>
            <Ionicons name={save ? 'download-outline' : 'share-social-outline'} size={19} color={ink} />
            <Text style={[styles.label, { color: ink }]}>
              {save ? t('Save to Gallery', 'Gallery ထဲ သိမ်းရန်') : t('Share PNG', 'PNG မျှဝေရန်')}
            </Text>
          </Pressable>
        );
      })}
      {busy && <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecondary }}>
        {t('Preparing image…', 'ပုံထုတ်နေသည်…')}
      </Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: { flexGrow: 1, minHeight: 48, flexDirection: 'row', gap: 6, alignItems: 'center',
    justifyContent: 'center', borderRadius: 24, padding: 10 },
  label: { fontWeight: '800', flexShrink: 1 },
});
