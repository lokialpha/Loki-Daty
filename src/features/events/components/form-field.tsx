import type { ReactNode } from 'react';
import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { useTheme } from '../../../theme/provider';
import { radius, spacing, type ThemeColors } from '../../../theme/tokens';

type FormFieldProps = {
  label: string;
  hint?: string;
  error?: string;
  children?: ReactNode;
} & TextInputProps;

export function FormField({ label, hint, error, children, style, ...inputProps }: FormFieldProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      {children ? (
        children
      ) : (
        <TextInput
          {...inputProps}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, style]}
        />
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!error && hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrapper: {
      gap: spacing.xs,
    },
    label: {
      color: colors.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    input: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.md,
      borderWidth: 1,
      color: colors.textPrimary,
      fontSize: 16,
      minHeight: 52,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    hint: {
      color: colors.textMuted,
      fontSize: 13,
    },
    error: {
      color: colors.danger,
      fontSize: 13,
      fontWeight: '600',
    },
  });
}
