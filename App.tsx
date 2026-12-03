import * as ImagePicker from 'expo-image-picker';
import { useShareIntent } from 'expo-share-intent';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  StatusBar as NativeStatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { purgeTemporaryFiles } from './src/core/cacheManager';
import { loadDocument } from './src/core/documentLoader';
import { CameraScreen } from './src/screens/CameraScreen';
import { EditorScreen } from './src/screens/EditorScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import type { DocumentSource, SourceDocument } from './src/types/document';
import { COLORS } from './src/ui/ActionButton';

/**
 * Android'de uygulama kenardan kenara çizilir. react-native-safe-area-context sabit yığında
 * olmadığı için sistem çubuklarının yüksekliği yaklaşık verilir: üstte durum çubuğu, altta
 * 3 tuşlu gezinme çubuğuna yetecek pay.
 */
const TOP_INSET = NativeStatusBar.currentHeight ?? 0;
const BOTTOM_INSET = 48;

type Screen = 'home' | 'camera' | 'editor';

export default function App() {
  const [cleaned, setCleaned] = useState(false);

  // Açılış temizliği, paylaşım modülü dosya kopyalamadan ÖNCE biter: paylaşılan görsel,
  // useShareIntent bağlanıp getShareIntent çağrıldığında önbelleğe kopyalanıyor.
  useEffect(() => {
    purgeTemporaryFiles(); // eşzamanlı ve hata fırlatmaz
    setCleaned(true);
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="dark" />
      <View style={styles.frame}>
        {cleaned ? (
          <Main />
        ) : (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        )}
      </View>
    </GestureHandlerRootView>
  );
}

function Main() {
  const [screen, setScreen] = useState<Screen>('home');
  const [document, setDocument] = useState<SourceDocument | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const { hasShareIntent, shareIntent, resetShareIntent, error } = useShareIntent();

  const openInput = useCallback(async (input: string, source: DocumentSource) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setScreen('home');
    try {
      // Yeni belge: ön işleme + önbellekte yalnız bu belgeyi bırakan temizlik.
      const loaded = await loadDocument(input, source);
      setDocument(loaded);
      setScreen('editor');
    } catch {
      Alert.alert('Görsel açılamadı', 'Lütfen başka bir görsel deneyin.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  // Başka uygulamadan "Paylaş" ile gelen görsel (uygulama kapalıyken ya da açıkken).
  useEffect(() => {
    if (!hasShareIntent || busy) return;
    const file = shareIntent.files?.find((item) => item.path && item.mimeType?.startsWith('image/'));
    resetShareIntent();
    if (file) {
      void openInput(file.path, 'share-intent');
    } else {
      Alert.alert('Desteklenmeyen içerik', 'Yalnızca fotoğraf paylaşabilirsiniz.');
    }
  }, [hasShareIntent, shareIntent, busy, openInput, resetShareIntent]);

  useEffect(() => {
    if (error) Alert.alert('Görsel açılamadı', 'Paylaşılan dosya okunamadı.');
  }, [error]);

  useEffect(() => {
    if (screen !== 'camera') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setScreen('home');
      return true;
    });
    return () => subscription.remove();
  }, [screen]);

  const pickFromGallery = useCallback(async () => {
    try {
      // Android Photo Picker: galeri izni istemez, seçilen tek görselin kopyasını verir.
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        allowsMultipleSelection: false,
        quality: 1,
        exif: false,
      });
      const asset = result.canceled ? undefined : result.assets[0];
      if (asset) await openInput(asset.uri, 'gallery');
    } catch {
      Alert.alert('Galeri açılamadı', 'Lütfen tekrar deneyin.');
    }
  }, [openInput]);

  const closeEditor = useCallback(() => {
    // Belge dosyası burada silinmez: az önce paylaşıldıysa alıcı henüz okuyor olabilir.
    setScreen('home');
    setDocument(null);
  }, []);

  if (screen === 'camera') {
    return (
      <CameraScreen
        onCapture={(uri) => void openInput(uri, 'camera')}
        onCancel={() => setScreen('home')}
      />
    );
  }

  if (screen === 'editor' && document) {
    return <EditorScreen key={document.uri} document={document} onClose={closeEditor} />;
  }

  return (
    <HomeScreen
      busy={busy}
      onCamera={() => setScreen('camera')}
      onGallery={() => void pickFromGallery()}
    />
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  frame: {
    flex: 1,
    paddingTop: TOP_INSET,
    paddingBottom: BOTTOM_INSET,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
