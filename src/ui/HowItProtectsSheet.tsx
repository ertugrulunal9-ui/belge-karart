import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from './ActionButton';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { BORDER, COLORS, RADIUS, SPACE, TYPOGRAPHY } from './theme';

interface HowItProtectsSheetProps {
  visible: boolean;
  onClose: () => void;
}

interface Pillar {
  icon: IconName;
  title: string;
  body: string;
}

const PILLARS: readonly Pillar[] = [
  {
    icon: 'wifiOff',
    title: 'İnternet İzni Yok',
    body: 'Yayın sürümünde ağ izni derlemeden kaldırılmıştır. Telefonunuzun Ayarlar → Uygulamalar → İzinler ekranında yalnızca Kamera görünür.',
  },
  {
    icon: 'shield',
    title: 'Gerçek Piksel Silme',
    body: 'Yarı saydam katman veya geri döndürülebilir bulanıklaştırma kullanılmaz; karartılan alanlar tam opak siyahla ezilir ve görüntü sıfırdan JPEG üretilir.',
  },
  {
    icon: 'check',
    title: 'Gizli Veriler Silinir (EXIF)',
    body: 'GPS konumu, cihaz modeli ve çekim üst verisi her dışa aktarımda silinir ve paylaşım öncesi yapısal olarak doğrulanır.',
  },
  {
    icon: 'eyeOff',
    title: 'Galeriye ve Buluta Yazmaz',
    body: 'Geçici dosyalar yalnızca uygulamanın önbelleğinde tutulur, Google Fotoğraflar yedeğine girmez ve yeni belgede otomatik temizlenir.',
  },
];

export function HowItProtectsSheet({ visible, onClose }: HowItProtectsSheetProps) {
  if (!visible) return null;

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} accessibilityLabel="Kapat" />
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              Belge Karart Nasıl Korur?
            </Text>
            <Text style={styles.subtitle}>
              Tüm işlemler telefonunuzun içinde, internetsiz gerçekleşir.
            </Text>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
            {PILLARS.map((item) => (
              <View key={item.title} style={styles.row}>
                <View style={styles.iconBox}>
                  <Icon name={item.icon} size={18} color={COLORS.accentTrust} />
                </View>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                  <Text style={styles.rowBody}>{item.body}</Text>
                </View>
              </View>
            ))}

            <View style={styles.kvkkNote}>
              <Text style={styles.kvkkText}>
                Not: KVKK 2025/2120 ilke kararı gereği konaklama tesislerinin kimlik fotokopisi
                alması hukuka aykırıdır; yalnızca zorunlu belge paylaşımları için filigran kullanın.
              </Text>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <ActionButton label="Anladım" variant="primary" onPress={onClose} />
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
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    backgroundColor: COLORS.bgSurface,
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: BORDER.hairline,
    borderColor: COLORS.borderSubtle,
    maxHeight: '84%',
    paddingTop: SPACE.md,
    paddingBottom: SPACE.xl,
    elevation: 6,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.borderDefault,
    marginBottom: SPACE.md,
  },
  header: {
    paddingHorizontal: SPACE.xxl,
    paddingBottom: SPACE.md,
    gap: SPACE.xs,
    borderBottomWidth: BORDER.hairline,
    borderBottomColor: COLORS.borderSubtle,
  },
  title: {
    ...TYPOGRAPHY.title,
    color: COLORS.inkPrimary,
  },
  subtitle: {
    ...TYPOGRAPHY.bodyCompact,
    color: COLORS.inkSecondary,
  },
  scroll: {
    flexGrow: 0,
  },
  list: {
    paddingHorizontal: SPACE.xxl,
    paddingVertical: SPACE.lg,
    gap: SPACE.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.md,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentTrustSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  rowText: {
    flex: 1,
    gap: 3,
  },
  rowTitle: {
    ...TYPOGRAPHY.section,
    color: COLORS.inkPrimary,
  },
  rowBody: {
    ...TYPOGRAPHY.bodyCompact,
    color: COLORS.inkSecondary,
  },
  kvkkNote: {
    backgroundColor: COLORS.bgCanvas,
    borderRadius: RADIUS.md,
    borderWidth: BORDER.hairline,
    borderColor: COLORS.borderSubtle,
    padding: SPACE.md,
  },
  kvkkText: {
    ...TYPOGRAPHY.badge,
    fontWeight: '400',
    letterSpacing: 0,
    lineHeight: 18,
    color: COLORS.inkSecondary,
  },
  footer: {
    paddingHorizontal: SPACE.xxl,
    paddingTop: SPACE.sm,
  },
});
