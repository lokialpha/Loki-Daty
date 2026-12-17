import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';

import { useTheme } from '../../../theme/provider';
import type { EventType } from '../domain/types';

const icons = { birthday: 'gift', anniversary: 'heart', custom: 'star' } as const;

export function EventSymbol({ type, size = 44 }: { type: EventType; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{
      width: size, height: size, borderRadius: size * 0.36,
      backgroundColor: colors[`${type}Soft`],
      alignItems: 'center', justifyContent: 'center',
    }}>
      <Ionicons name={icons[type]} color={colors[type]} size={size * 0.52} />
    </View>
  );
}
