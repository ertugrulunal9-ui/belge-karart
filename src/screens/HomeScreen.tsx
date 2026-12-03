import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ActionButton, COLORS } from '../ui/ActionButton';

interface HomeScreenProps {
  busy: boolean;
  onCamera: () => void;
  onGallery: () => void;
}

export function HomeScreen({ busy, onCamera, onGallery }: HomeScreenProps) {
  return (
    <View style={styles.container}>
      <View style={styles.intro}>
        <Text style={styles.title}>Belge Temizleyici</Text>
        <Text style={styles.body}>
          Kimlik, kart ya da dekonttaki bilgileri kalıcı olarak karartın, filigran ekleyin ve
          gönderin. Her şey telefonunuzda kalır; internet kullanılmaz.
        </Text>
        <Text style={styles.hint}>Galeriden ya da WhatsApp'tan "Paylaş" ile de açabilirsiniz.</Text>
      </View>

      {busy ? (
        <View style={styles.busy}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.body}>Hazırlanıyor…</Text>
        </View>
      ) : (
        <View style={styles.actions}>
          <ActionButton label="Fotoğraf Çek" onPress={onCamera} />
          <ActionButton label="Galeriden Seç" variant="secondary" onPress={onGallery} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'space-between',
  },
  intro: {
    gap: 12,
    paddingTop: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
  },
  body: {
    fontSize: 17,
    lineHeight: 24,
    color: COLORS.text,
  },
  hint: {
    fontSize: 15,
    lineHeight: 21,
    color: COLORS.muted,
  },
  busy: {
    alignItems: 'center',
    gap: 12,
    paddingBottom: 24,
  },
  actions: {
    gap: 12,
    paddingBottom: 8,
  },
});
