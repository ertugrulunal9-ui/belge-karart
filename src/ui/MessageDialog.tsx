import { Modal, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from './ActionButton';
import type { ActionButtonVariant } from './ActionButton';
import { Icon } from './Icon';
import { BORDER, COLORS, RADIUS, SPACE, TYPOGRAPHY } from './theme';

export type DialogButtonVariant = Extract<ActionButtonVariant, 'primary' | 'trust' | 'secondary' | 'danger'>;

export interface DialogButton {
  label: string;
  onPress: () => void;
  variant?: DialogButtonVariant;
}

export type DialogTone = 'info' | 'warning' | 'danger';

/** Ekranların `useState` ile tuttuğu pencere içeriği; `null` = pencere kapalı. */
export interface DialogContent {
  title: string;
  message: string;
  tone?: DialogTone;
  /** Boşsa tek "Tamam" düğmesi gösterilir. */
  buttons?: DialogButton[];
  /** Donanım geri tuşu / dışarı kapatma. Verilmezse yalnız pencereyi kapatır. */
  onCancel?: () => void;
}

interface MessageDialogProps {
  /** `null` ise hiçbir şey çizilmez. */
  dialog: DialogContent | null;
  /** Pencereyi kapatır (düğmeler basılınca ve geri tuşunda çağrılır). */
  onClose: () => void;
}

/**
 * Sistem `Alert` düğmeleri ~54 dp olduğu için (56 dp kuralı) kendi penceremiz.
 * 360 dp ekranlarda ve büyük sistem yazı tipinde sıkışmayı önlemek için düğmeler
 * dikey yığılır.
 */
export function MessageDialog({ dialog, onClose }: MessageDialogProps) {
  if (!dialog) return null;
  const buttons: DialogButton[] = dialog.buttons ?? [{ label: 'Tamam', onPress: () => {} }];
  const tone = dialog.tone;

  const cancel = () => {
    onClose();
    dialog.onCancel?.();
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={cancel}
    >
      <View style={styles.backdrop}>
        <View
          style={styles.card}
          accessibilityViewIsModal
          accessibilityRole="alert"
          accessibilityLabel={`${dialog.title}. ${dialog.message}`}
        >
          {tone && (
            <View
              style={[
                styles.toneBadge,
                tone === 'warning' && styles.toneWarning,
                tone === 'danger' && styles.toneDanger,
                tone === 'info' && styles.toneInfo,
              ]}
            >
              <Icon
                name={tone === 'info' ? 'shield' : 'alert'}
                size={20}
                color={
                  tone === 'warning'
                    ? COLORS.warning
                    : tone === 'danger'
                      ? COLORS.danger
                      : COLORS.accentTrust
                }
              />
            </View>
          )}
          <Text style={styles.title} accessibilityRole="header">
            {dialog.title}
          </Text>
          <Text style={styles.message}>{dialog.message}</Text>
          <View style={styles.actions}>
            {buttons.map((button, index) => (
              <ActionButton
                key={`${button.label}-${index}`}
                label={button.label}
                variant={button.variant ?? (index === 0 ? 'primary' : 'secondary')}
                onPress={() => {
                  onClose();
                  button.onPress();
                }}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACE.xxl,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.bgSurface,
    borderRadius: RADIUS.xl,
    borderWidth: BORDER.hairline,
    borderColor: COLORS.borderSubtle,
    padding: SPACE.xxl,
    gap: SPACE.md,
    elevation: 6,
  },
  toneBadge: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACE.xs,
  },
  toneInfo: {
    backgroundColor: COLORS.accentTrustSoft,
  },
  toneWarning: {
    backgroundColor: COLORS.warningSoft,
  },
  toneDanger: {
    backgroundColor: COLORS.dangerSoft,
  },
  title: {
    ...TYPOGRAPHY.title,
    color: COLORS.inkPrimary,
  },
  message: {
    ...TYPOGRAPHY.body,
    color: COLORS.inkSecondary,
  },
  actions: {
    flexDirection: 'column',
    gap: 10,
    marginTop: SPACE.sm,
  },
});
