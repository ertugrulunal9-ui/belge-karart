import * as ImagePicker from 'expo-image-picker';
import { useShareIntent } from 'expo-share-intent';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  StyleSheet,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { purgeTemporaryFiles } from './src/core/cacheManager';
import { loadDocument } from './src/core/documentLoader';
import { CameraScreen } from './src/screens/CameraScreen';
import { EditorScreen } from './src/screens/EditorScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import type { DocumentSource, SourceDocument } from './src/types/document';
import { COLORS } from './src/ui/ActionButton';
import { MessageDialog } from './src/ui/MessageDialog';
import type { DialogContent } from './src/ui/MessageDialog';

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
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Frame>
          {cleaned ? (
            <Main />
          ) : (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
          )}
        </Frame>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Android'de uygulama kenardan kenara çizilir: içerik, sistem çubuklarının (durum çubuğu,
 * gezinme/hareket çubuğu) gerçek payı kadar içeri alınır. Ekranların kendi iç boşluğu
 * (16-24 dp) alt kenarda ayrıca nefes payı bırakır, bu yüzden ek en az pay konmaz.
 */
function Frame({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.frame, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {children}
    </View>
  );
}

function Main() {
  const [screen, setScreen] = useState<Screen>('home');
  const [document, setDocument] = useState<SourceDocument | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [dialog, setDialog] = useState<DialogContent | null>(null);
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
      setDialog({ title: 'Görsel açılamadı', message: 'Lütfen başka bir görsel deneyin.' });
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
      setDialog({ title: 'Desteklenmeyen içerik', message: 'Yalnızca fotoğraf paylaşabilirsiniz.' });
    }
  }, [hasShareIntent, shareIntent, busy, openInput, resetShareIntent]);

  useEffect(() => {
    if (error) setDialog({ title: 'Görsel açılamadı', message: 'Paylaşılan dosya okunamadı.' });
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
      setDialog({ title: 'Galeri açılamadı', message: 'Lütfen tekrar deneyin.' });
    }
  }, [openInput]);

  const closeEditor = useCallback(() => {
    // Belge dosyası burada silinmez: az önce paylaşıldıysa alıcı henüz okuyor olabilir.
    setScreen('home');
    setDocument(null);
  }, []);

  const closeDialog = useCallback(() => setDialog(null), []);

  let content;
  if (screen === 'camera') {
    content = (
      <CameraScreen
        onCapture={(uri) => void openInput(uri, 'camera')}
        onCancel={() => setScreen('home')}
      />
    );
  } else if (screen === 'editor' && document) {
    content = <EditorScreen key={document.uri} document={document} onClose={closeEditor} />;
  } else {
    content = (
      <HomeScreen
        busy={busy}
        onCamera={() => setScreen('camera')}
        onGallery={() => void pickFromGallery()}
      />
    );
  }

  return (
    <>
      {content}
      <MessageDialog dialog={dialog} onClose={closeDialog} />
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  frame: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
