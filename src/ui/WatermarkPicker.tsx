import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  CUSTOM_TEXT_MAX_LENGTH,
  WATERMARK_PRESET_LABELS,
  sanitizeCustomText,
} from '../core/watermarkLayout';
import type { Watermark, WatermarkPreset } from '../types/document';
import { ActionButton, COLORS, MIN_TOUCH } from './ActionButton';

const PRESETS = Object.entries(WATERMARK_PRESET_LABELS) as [WatermarkPreset, string][];

interface ChipProps {
  label: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}

function Chip({ label, selected, disabled, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>{label}</Text>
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
  const [draft, setDraft] = useState(value.kind === 'custom' ? value.text : '');

  const confirmCustom = () => {
    const text = sanitizeCustomText(draft);
    if (text) onChange({ kind: 'custom', text });
    setEditing(false);
  };

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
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
          label="+ Özel"
          selected={value.kind === 'custom'}
          disabled={disabled}
          onPress={() => setEditing(true)}
        />
      </ScrollView>

      {editing && (
        <View style={styles.customRow}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            maxLength={CUSTOM_TEXT_MAX_LENGTH}
            placeholder="Örn. Kira başvurusu"
            placeholderTextColor={COLORS.muted}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={confirmCustom}
            accessibilityLabel="Özel filigran metni"
            style={styles.input}
          />
          <ActionButton label="Tamam" onPress={confirmCustom} />
          <ActionButton label="Vazgeç" variant="secondary" onPress={() => setEditing(false)} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 8,
    paddingHorizontal: 16,
  },
  chip: {
    minHeight: MIN_TOUCH,
    minWidth: MIN_TOUCH,
    paddingHorizontal: 16,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipLabel: {
    fontSize: 16,
    color: COLORS.text,
  },
  chipLabelSelected: {
    color: COLORS.onPrimary,
    fontWeight: '600',
  },
  dimmed: {
    opacity: 0.5,
  },
  customRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  input: {
    flex: 1,
    minHeight: MIN_TOUCH,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    fontSize: 16,
    color: COLORS.text,
  },
});
