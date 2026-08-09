import { Image, StyleSheet } from 'react-native';

import { useTheme } from '../../../theme/provider';
import { type ThemeColors } from '../../../theme/tokens';
import { useProfileImageDisplayUri } from '../lib/use-profile-image-display-uri';

type EventAvatarProps = {
  label: string;
  imageUri: string | null;
  size?: number;
};

export function EventAvatar({ imageUri, size = 44 }: EventAvatarProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors, size);
  const displayUri = useProfileImageDisplayUri(imageUri);

  return (
    <Image
      source={displayUri ? { uri: displayUri } : require('../../../../assets/icon.png')}
      style={styles.image}
    />
  );
}

function createStyles(colors: ThemeColors, size: number) {
  const borderRadius = size / 2;

  return StyleSheet.create({
    image: {
      backgroundColor: colors.surfaceAlt,
      borderColor: colors.border,
      borderRadius,
      borderWidth: 1,
      height: size,
      width: size,
    },
  });
}
