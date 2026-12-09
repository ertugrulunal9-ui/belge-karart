import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '../ui/ActionButton';
import { HowItProtectsSheet } from '../ui/HowItProtectsSheet';
import { Icon } from '../ui/Icon';
import type { IconName } from '../ui/Icon';
import { BORDER, COLORS, MIN_TOUCH, RADIUS, SPACE, TYPOGRAPHY } from '../ui/theme';

interface HomeScreenProps {
  busy: boolean;
  onCamera: () => void;
  onGallery: () => void;
  onPdf: () => void;
}

interface TrustRow {
  icon: IconName;
  title: string;
  subtitle: string;
}

const TRUST_ROWS: readonly TrustRow[] = [
  {
    icon: 'wifiOff',
    title: 'İnternet izni yok',
    subtitle: 'Belgeniz telefonunuzdan hiç çıkmaz',
  },
  {
    icon: 'eyeOff',
    title: 'Galeriye kaydetmez',
    subtitle: 'Gönderim sonrası kopya birikmez',
  },
  {
    icon: 'shield',
    title: 'Kalıcı karartma & EXIF temizliği',
    subtitle: 'Konum ve cihaz verisi silinir',
  },
];

export function HomeScreen({ busy, onCamera, onGallery, onPdf }: HomeScreenProps) {
  const [sheetVisible, setSheetVisible] = useState(false);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.appIcon}
            accessibilityIgnoresInvertColors
          />
          <View style={styles.brandText}>
            <Text style={styles.title} accessibilityRole="header">
              Belge Karart
            </Text>
            <Text style={styles.subtitle}>
              Hassas bilgileri kalıcı karartın, tarihli filigranla güvenle gönderin.
            </Text>
          </View>
        </View>

        <View style={styles.trustCard}>
          <View style={styles.trustList}>
            {TRUST_ROWS.map((row) => (
              <View key={row.title} style={styles.trustRow}>
                <View style={styles.trustIconWrap}>
                  <Icon name={row.icon} size={17} color={COLORS.accentTrust} />
                </View>
                <View style={styles.trustCopy}>
                  <Text style={styles.trustTitle}>{row.title}</Text>
                  <Text style={styles.trustSubtitle}>{row.subtitle}</Text>
                </View>
              </View>
            ))}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Nasıl korur?"
            onPress={() => setSheetVisible(true)}
            style={({ pressed }) => [styles.howRow, pressed && styles.howRowPressed]}
          >
            <Text style={styles.howLabel}>Nasıl korur?</Text>
            <Icon name="chevronRight" size={18} color={COLORS.accentTrust} />
          </Pressable>
        </View>
      </View>

      {busy ? (
        <View style={styles.busyBox}>
          <ActivityIndicator size="large" color={COLORS.accentTrust} />
          <Text style={styles.busyTitle}>Belge hazırlanıyor…</Text>
          <Text style={styles.busySubtitle}>Her şey cihazınızda işleniyor</Text>
        </View>
      ) : (
        <View style={styles.actions}>
          <ActionButton
            label="Fotoğraf Çek"
            icon="camera"
            onPress={onCamera}
            style={styles.primaryCta}
          />
          <View style={styles.secondaryRow}>
            <ActionButton
              label="Galeri"
              variant="secondary"
              icon="gallery"
              onPress={onGallery}
              style={styles.secondaryBtn}
            />
            <ActionButton
              label="PDF Seç"
              variant="secondary"
              icon="document"
              onPress={onPdf}
              style={styles.secondaryBtn}
            />
          </View>
          <View style={styles.shareTip}>
            <Icon name="share" size={16} color={COLORS.inkSecondary} />
            <Text style={styles.shareTipText}>
              Galeri, Dosyalar veya WhatsApp&apos;tan &quot;Paylaş → Belge Karart&quot; ile görsel
              veya PDF açın.
            </Text>
          </View>
        </View>
      )}

      <HowItProtectsSheet visible={sheetVisible} onClose={() => setSheetVisible(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: SPACE.xl,
    paddingTop: SPACE.xl,
    paddingBottom: SPACE.md,
    justifyContent: 'space-between',
  },
  header: {
    gap: SPACE.xl,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  appIcon: {
    width: 44,
    height: 44,
    borderRadius: 11,
    marginTop: 2,
  },
  brandText: {
    flex: 1,
    gap: SPACE.xs,
  },
  title: {
    ...TYPOGRAPHY.display,
    color: COLORS.inkPrimary,
  },
  subtitle: {
    ...TYPOGRAPHY.bodyCompact,
    fontSize: 15,
    lineHeight: 21,
    color: COLORS.inkSecondary,
  },
  trustCard: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: RADIUS.lg,
    borderWidth: BORDER.hairline,
    borderColor: COLORS.borderSubtle,
    overflow: 'hidden',
  },
  trustList: {
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  trustIconWrap: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentTrustSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustCopy: {
    flex: 1,
    gap: 1,
  },
  trustTitle: {
    ...TYPOGRAPHY.chip,
    fontWeight: '600',
    color: COLORS.inkPrimary,
  },
  trustSubtitle: {
    ...TYPOGRAPHY.badge,
    fontWeight: '400',
    letterSpacing: 0,
    color: COLORS.inkSecondary,
  },
  howRow: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: SPACE.lg,
    borderTopWidth: BORDER.hairline,
    borderTopColor: COLORS.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  howRowPressed: {
    backgroundColor: COLORS.bgSurfaceSubtle,
  },
  howLabel: {
    ...TYPOGRAPHY.chip,
    fontWeight: '600',
    color: COLORS.accentTrust,
  },
  busyBox: {
    minHeight: 132,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    paddingBottom: SPACE.md,
  },
  busyTitle: {
    ...TYPOGRAPHY.section,
    color: COLORS.inkPrimary,
  },
  busySubtitle: {
    ...TYPOGRAPHY.bodyCompact,
    color: COLORS.inkSecondary,
  },
  actions: {
    gap: SPACE.md,
  },
  primaryCta: {
    minHeight: 60,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    paddingHorizontal: SPACE.md,
  },
  shareTip: {
    backgroundColor: COLORS.bgSurfaceSubtle,
    borderRadius: RADIUS.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  shareTipText: {
    ...TYPOGRAPHY.bodyCompact,
    fontSize: 13.5,
    lineHeight: 18,
    color: COLORS.inkSecondary,
    flex: 1,
  },
});
