import { Modal, StyleSheet, Text, View } from 'react-native';

import { ActionButton, COLORS } from './ActionButton';

export interface DialogButton {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
}

/** Ekranların `useState` ile tuttuğu pencere içeriği; `null` = pencere kapalı. */
export interface DialogContent {
  title: string;
  message: string;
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
 * Sistem `Alert` düğmeleri ~54 dp olduğu için (56 dp kuralı) kendi küçük penceremiz.
 * Android'de Modal geri tuşunu kendisi tüketir: ekranın BackHandler'ı çalışmaz.
 */
export function MessageDialog({ dialog, onClose }: MessageDialogProps) {
  if (!dialog) return null;
  const buttons: DialogButton[] = dialog.buttons ?? [{ label: 'Tamam', onPress: () => {} }];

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
          <Text style={styles.title} accessibilityRole="header">
            {dialog.title}
          </Text>
          <Text style={styles.message}>{dialog.message}</Text>
          <View style={styles.actions}>
            {buttons.map((button, index) => (
              <ActionButton
                key={`${button.label}-${index}`}
                label={button.label}
                variant={button.variant ?? (index === buttons.length - 1 ? 'primary' : 'secondary')}
                onPress={() => {
                  onClose();
                  button.onPress();
                }}
                style={styles.button}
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
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 24,
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  message: {
    fontSize: 17,
    lineHeight: 24,
    color: COLORS.text,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  button: {
    flex: 1,
  },
});
