import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import { Icon } from './Icon';
import type { IconName } from './Icon';
import { BORDER, COLORS, MIN_TOUCH, RADIUS, SPACE, TYPOGRAPHY } from './theme';

export { COLORS, MIN_TOUCH };

export type ActionButtonVariant = 'primary' | 'trust' | 'secondary' | 'danger' | 'toolbar';

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  variant?: ActionButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

export function ActionButton({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  accessibilityHint,
  style,
}: ActionButtonProps) {
  const isDisabled = disabled || loading;

  const textColor =
    variant === 'primary'
      ? COLORS.inkOnPrimary
      : variant === 'trust'
        ? COLORS.inkOnTrust
        : variant === 'danger'
          ? COLORS.inkOnPrimary
          : COLORS.inkPrimary;

  if (variant === 'toolbar') {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        disabled={isDisabled}
        onPress={onPress}
        style={({ pressed }) => [styles.toolbarHitbox, pressed && !isDisabled && styles.pressedScale, style]}
      >
        {({ pressed }) => (
          <View
            style={[
              styles.toolbarPill,
              pressed && !isDisabled && styles.secondaryPressed,
              isDisabled && styles.disabled,
            ]}
          >
            {icon && <Icon name={icon} size={17} color={textColor} />}
            <Text style={[styles.toolbarLabel, { color: textColor }]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        )}
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'trust' && styles.trust,
        variant === 'secondary' && styles.secondary,
        variant === 'danger' && styles.danger,
        pressed && !isDisabled && variant === 'primary' && styles.primaryPressed,
        pressed && !isDisabled && variant === 'trust' && styles.trustPressed,
        pressed && !isDisabled && variant === 'secondary' && styles.secondaryPressed,
        pressed && !isDisabled && variant === 'danger' && styles.dangerPressed,
        pressed && !isDisabled && styles.pressedScale,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        icon && <Icon name={icon} size={19} color={textColor} />
      )}
      <Text style={[styles.label, { color: textColor }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    paddingHorizontal: SPACE.xl,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
  },
  primary: {
    backgroundColor: COLORS.primary,
  },
  primaryPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  trust: {
    backgroundColor: COLORS.accentTrust,
  },
  trustPressed: {
    backgroundColor: COLORS.accentTrustPressed,
  },
  secondary: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: BORDER.hairline,
    borderColor: COLORS.borderDefault,
  },
  secondaryPressed: {
    backgroundColor: COLORS.bgSurfaceSubtle,
  },
  danger: {
    backgroundColor: COLORS.danger,
  },
  dangerPressed: {
    backgroundColor: COLORS.dangerPressed,
  },
  pressedScale: {
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.38,
  },
  label: {
    ...TYPOGRAPHY.cta,
  },
  toolbarHitbox: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    justifyContent: 'center',
  },
  toolbarPill: {
    height: 40,
    paddingHorizontal: SPACE.md,
    borderRadius: 10,
    borderWidth: BORDER.hairline,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.bgSurface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  toolbarLabel: {
    ...TYPOGRAPHY.chip,
    fontWeight: '600',
  },
});
