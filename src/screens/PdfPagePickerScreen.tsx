import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { renderPdfThumbnail } from '../core/pdfLoader';
import { ActionButton } from '../ui/ActionButton';
import { BORDER, COLORS, MIN_TOUCH, RADIUS, SPACE, TYPOGRAPHY } from '../ui/theme';

interface PdfPagePickerScreenProps {
  pdfUri: string;
  pageCount: number;
  busy: boolean;
  onSelectPage: (pageIndex: number) => void;
  onCancel: () => void;
}

export function PdfPagePickerScreen({
  pdfUri,
  pageCount,
  busy,
  onSelectPage,
  onCancel,
}: PdfPagePickerScreenProps) {
  const [thumbs, setThumbs] = useState<Record<number, string>>({});

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy) onCancel();
      return true;
    });
    return () => subscription.remove();
  }, [busy, onCancel]);

  useEffect(() => {
    let alive = true;
    setThumbs({});

    (async () => {
      for (let i = 0; i < pageCount; i += 1) {
        if (!alive) return;
        try {
          const rendered = await renderPdfThumbnail(pdfUri, i);
          if (!alive) return;
          setThumbs((prev) => ({ ...prev, [i]: rendered.uri }));
        } catch {
          // Küçük önizleme çizilemezse kart yine de seçilebilir kalır.
        }
      }
    })();

    return () => {
      alive = false;
    };
  }, [pdfUri, pageCount]);

  const pages = Array.from({ length: pageCount }, (_, i) => i);

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <ActionButton
          label="Kapat"
          variant="toolbar"
          icon="close"
          onPress={onCancel}
          disabled={busy}
        />
        <Text style={styles.toolbarTitle} numberOfLines={1}>
          Sayfa Seçin ({pageCount} sayfa)
        </Text>
        <View style={styles.toolbarSpacer} />
      </View>

      <FlatList
        data={pages}
        keyExtractor={(item) => `page-${item}`}
        numColumns={2}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={styles.row}
        renderItem={({ item: pageIndex }) => {
          const thumbUri = thumbs[pageIndex];
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Sayfa ${pageIndex + 1}`}
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={() => onSelectPage(pageIndex)}
              style={({ pressed }) => [
                styles.card,
                pressed && !busy && styles.cardPressed,
                busy && styles.cardDisabled,
              ]}
            >
              <View style={styles.thumbBox}>
                {thumbUri ? (
                  <Image
                    source={{ uri: thumbUri }}
                    style={styles.thumbImage}
                    resizeMode="contain"
                  />
                ) : (
                  <ActivityIndicator size="small" color={COLORS.accentTrust} />
                )}
              </View>
              <View style={styles.cardFooter}>
                <Text style={styles.cardLabel}>Sayfa {pageIndex + 1}</Text>
              </View>
            </Pressable>
          );
        }}
      />

      {busy && (
        <View style={styles.busyOverlay} accessibilityLiveRegion="polite">
          <View style={styles.busyCard}>
            <ActivityIndicator size="large" color={COLORS.accentTrust} />
            <Text style={styles.busyText}>Sayfa hazırlanıyor…</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
  },
  toolbar: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.md,
    backgroundColor: COLORS.bgSurface,
    borderBottomWidth: BORDER.hairline,
    borderBottomColor: COLORS.borderSubtle,
  },
  toolbarTitle: {
    ...TYPOGRAPHY.chip,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    flex: 1,
    color: COLORS.inkPrimary,
    textAlign: 'center',
  },
  toolbarSpacer: {
    width: 80,
  },
  grid: {
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  row: {
    gap: SPACE.md,
  },
  card: {
    flex: 1,
    maxWidth: '48.5%',
    minHeight: 196,
    backgroundColor: COLORS.bgSurface,
    borderRadius: RADIUS.md,
    borderWidth: BORDER.hairline,
    borderColor: COLORS.borderSubtle,
    overflow: 'hidden',
  },
  cardPressed: {
    backgroundColor: COLORS.bgSurfaceSubtle,
    transform: [{ scale: 0.985 }],
  },
  cardDisabled: {
    opacity: 0.5,
  },
  thumbBox: {
    flex: 1,
    minHeight: 152,
    padding: SPACE.sm,
    backgroundColor: COLORS.bgSurfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  cardFooter: {
    minHeight: MIN_TOUCH - 12,
    paddingHorizontal: SPACE.md,
    borderTopWidth: BORDER.hairline,
    borderTopColor: COLORS.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: {
    ...TYPOGRAPHY.chip,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    color: COLORS.inkPrimary,
  },
  busyOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: COLORS.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACE.xxl,
  },
  busyCard: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: RADIUS.lg,
    borderWidth: BORDER.hairline,
    borderColor: COLORS.borderSubtle,
    paddingVertical: SPACE.xl,
    paddingHorizontal: SPACE.xxl,
    alignItems: 'center',
    gap: SPACE.md,
    elevation: 6,
  },
  busyText: {
    ...TYPOGRAPHY.section,
    color: COLORS.inkPrimary,
  },
});
