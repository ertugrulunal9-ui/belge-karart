import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  CUSTOM_TEXT_MAX_LENGTH,
  WATERMARK_PRESET_LABELS,
  buildWatermarkText,
  formatWatermarkDate,
  sanitizeCustomText,
} from '../core/watermarkLayout';
import type { Watermark, WatermarkPreset } from '../types/document';
import { ActionButton } from './ActionButton';
import { Icon } from './Icon';
import { BORDER, COLORS, MIN_TOUCH, RADIUS, SPACE, TYPOGRAPHY } from './theme';

const PRESETS = Object.entries(WATERMARK_PRESET_LABELS) as [WatermarkPreset, string][];

interface ChipProps {
  label: string;
  selected: boolean;
  disabled: boolean;
  hasEditIcon?: boolean;
  onPress: () => void;
}

function Chip({ label, selected, disabled, hasEditIcon = false, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.chipHitbox}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.chipPill,
            selected && styles.chipPillSelected,
            pressed && !disabled && (selected ? styles.chipPillSelectedPressed : styles.chipPillPressed),
            disabled && styles.dimmed,
          ]}
        >
          {hasEditIcon && (
            <Icon
              name="edit"
              size={13}
              color={selected ? COLORS.inkOnPrimary : COLORS.inkPrimary}
            />
          )}
          <Text
            style={[styles.chipLabel, selected && styles.chipLabelSelected]}
            numberOfLines={1}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

interface WatermarkPickerProps {
  value: Watermark;
  onChange: (watermark: Watermark) => void;
  disabled?: boolean;
}

export function WatermarkPicker({ value, onChange, disabled = false }: WatermarkPickerProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const today = new Date();
  const activeText = buildWatermarkText(value, today);

  const openCustomModal = () => {
    setDraft(value.kind === 'custom' ? value.text : '');
    setEditing(true);
  };

  const sanitizedDraft = sanitizeCustomText(draft);
  const draftLength = Array.from(draft).length;
  const customChipLabel =
    value.kind === 'custom'
      ? Array.from(value.text).length > 16
        ? `${Array.from(value.text).slice(0, 16).join('')}…`
        : value.text
      : '+ Özel';

  const confirmCustom = () => {
    if (!sanitizedDraft) return;
    onChange({ kind: 'custom', text: sanitizedDraft });
    setEditing(false);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.statusLine} numberOfLines={1}>
        {activeText ? `FİLİGRAN · ${activeText}` : 'FİLİGRAN (İSTEĞE BAĞLI)'}
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        <Chip
          label="Filigran Yok"
          selected={value.kind === 'none'}
          disabled={disabled}
          onPress={() => onChange({ kind: 'none' })}
        />
        {PRESETS.map(([preset, label]) => (
          <Chip
            key={preset}
            label={label}
            selected={value.kind === 'preset' && value.preset === preset}
            disabled={disabled}
            onPress={() => onChange({ kind: 'preset', preset })}
          />
        ))}
        <Chip
          label={customChipLabel}
          selected={value.kind === 'custom'}
          disabled={disabled}
          hasEditIcon={value.kind === 'custom'}
          onPress={openCustomModal}
        />
      </ScrollView>

      <Modal
        visible={editing}
        transparent
        animationType="slide"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setEditing(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        >
          <Pressable
            style={styles.modalDismiss}
            onPress={() => setEditing(false)}
            accessibilityLabel="Vazgeç"
          />
          <View style={styles.modalSheet} accessibilityViewIsModal>
            <Text style={styles.modalTitle} accessibilityRole="header">
              Özel filigran metni
            </Text>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              maxLength={CUSTOM_TEXT_MAX_LENGTH}
              placeholder="Örn. Ev sahibi kira başvurusu"
              placeholderTextColor={COLORS.inkTertiary}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={confirmCustom}
              accessibilityLabel="Özel filigran metni"
              style={styles.input}
            />
            <View style={styles.previewMetaRow}>
              <Text style={styles.previewText} numberOfLines={1}>
                {sanitizedDraft
                  ? `Önizleme: "${sanitizedDraft} · ${formatWatermarkDate(today)}"`
                  : `Tarih otomatik eklenir: ${formatWatermarkDate(today)}`}
              </Text>
              <Text style={styles.counterText}>
                {draftLength} / {CUSTOM_TEXT_MAX_LENGTH}
              </Text>
            </View>
            <View style={styles.modalActions}>
              <ActionButton
                label="Uygula"
                variant="primary"
                onPress={confirmCustom}
                disabled={!sanitizedDraft}
              />
              <ActionButton
                label="Vazgeç"
                variant="secondary"
                onPress={() => setEditing(false)}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: SPACE.sm,
  },
  statusLine: {
    ...TYPOGRAPHY.badge,
    fontVariant: ['tabular-nums'],
    color: COLORS.inkTertiary,
    paddingHorizontal: SPACE.lg,
    marginBottom: 2,
  },
  row: {
    gap: SPACE.sm,
    paddingHorizontal: SPACE.lg,
  },
  chipHitbox: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    justifyContent: 'center',
  },
  chipPill: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    borderWidth: BORDER.hairline,
    borderColor: COLORS.borderDefault,
    backgroundColor: COLORS.bgSurface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  chipPillPressed: {
    backgroundColor: COLORS.bgSurfaceSubtle,
  },
  chipPillSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipPillSelectedPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  chipLabel: {
    ...TYPOGRAPHY.chip,
    color: COLORS.inkPrimary,
  },
  chipLabelSelected: {
    color: COLORS.inkOnPrimary,
    fontWeight: '600',
  },
  dimmed: {
    opacity: 0.38,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.backdrop,
    justifyContent: 'flex-end',
  },
  modalDismiss: {
    flex: 1,
  },
  modalSheet: {
    backgroundColor: COLORS.bgSurface,
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: BORDER.hairline,
    borderColor: COLORS.borderSubtle,
    padding: SPACE.xxl,
    gap: SPACE.md,
    elevation: 6,
  },
  modalTitle: {
    ...TYPOGRAPHY.title,
    color: COLORS.inkPrimary,
  },
  input: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: SPACE.lg,
    borderRadius: RADIUS.md,
    borderWidth: BORDER.focus,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bgCanvas,
    fontSize: 17,
    color: COLORS.inkPrimary,
  },
  previewMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
  },
  previewText: {
    ...TYPOGRAPHY.badge,
    fontWeight: '400',
    letterSpacing: 0,
    fontVariant: ['tabular-nums'],
    color: COLORS.inkSecondary,
    flex: 1,
  },
  counterText: {
    ...TYPOGRAPHY.badge,
    fontVariant: ['tabular-nums'],
    color: COLORS.inkTertiary,
  },
  modalActions: {
    gap: 10,
    marginTop: SPACE.xs,
  },
});
