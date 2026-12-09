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
import {
  classifyPdfError,
  inspectPdf,
  isPdfInput,
  loadPdfPage,
  pickPdfFile,
} from './src/core/pdfLoader';
import { CameraScreen } from './src/screens/CameraScreen';
import { EditorScreen } from './src/screens/EditorScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { PdfPagePickerScreen } from './src/screens/PdfPagePickerScreen';
import type { DocumentSource, SourceDocument } from './src/types/document';
import { MessageDialog } from './src/ui/MessageDialog';
import type { DialogContent } from './src/ui/MessageDialog';
import { COLORS } from './src/ui/theme';

type Screen = 'home' | 'camera' | 'pdf-pages' | 'editor';

interface PendingPdf {
  uri: string;
  pageCount: number;
  source: DocumentSource;
}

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
        {cleaned ? (
          <Main />
        ) : (
          <Frame backgroundColor={COLORS.bgCanvas}>
            <StatusBar style="dark" />
            <View style={styles.center}>
              <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
          </Frame>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Android'de uygulama kenardan kenara çizilir: içerik, sistem çubuklarının (durum çubuğu,
 * gezinme/hareket çubuğu) gerçek payı kadar içeri alınır.
 */
function Frame({
  children,
  backgroundColor,
}: {
  children: ReactNode;
  backgroundColor: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.frame,
        { backgroundColor, paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      {children}
    </View>
  );
}

function Main() {
  const [screen, setScreen] = useState<Screen>('home');
  const [document, setDocument] = useState<SourceDocument | null>(null);
  const [pendingPdf, setPendingPdf] = useState<PendingPdf | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [dialog, setDialog] = useState<DialogContent | null>(null);
  const { hasShareIntent, shareIntent, resetShareIntent, error } = useShareIntent();

  const openInput = useCallback(async (input: string, source: DocumentSource) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setPendingPdf(null);
    setScreen('home');
    try {
      // Yeni belge: ön işleme + önbellekte yalnız bu belgeyi bırakan temizlik.
      const loaded = await loadDocument(input, source);
      setDocument(loaded);
      setScreen('editor');
    } catch {
      setDialog({
        title: 'Görsel açılamadı',
        message: 'Lütfen başka bir görsel deneyin.',
        tone: 'danger',
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const showPdfError = useCallback((err: unknown) => {
    purgeTemporaryFiles();
    if (classifyPdfError(err) === 'encrypted') {
      setDialog({
        title: 'Şifreli PDF açılamadı',
        message: 'Parola korumalı PDF dosyaları desteklenmiyor.',
        tone: 'warning',
      });
    } else {
      setDialog({
        title: 'PDF açılamadı',
        message: 'Dosya bozuk olabilir. Lütfen başka bir belge deneyin.',
        tone: 'danger',
      });
    }
  }, []);

  const openPdf = useCallback(
    async (input: string, source: DocumentSource) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      setPendingPdf(null);
      setScreen('home');
      try {
        const info = await inspectPdf(input);
        if (info.pageCount === 1) {
          const loaded = await loadPdfPage(info.uri, 0, source);
          setDocument(loaded);
          setScreen('editor');
        } else {
          setPendingPdf({ uri: info.uri, pageCount: info.pageCount, source });
          setScreen('pdf-pages');
        }
      } catch (err) {
        showPdfError(err);
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [showPdfError]
  );

  const selectPdfPage = useCallback(
    async (pageIndex: number) => {
      if (!pendingPdf || busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      try {
        const loaded = await loadPdfPage(pendingPdf.uri, pageIndex, pendingPdf.source);
        setPendingPdf(null);
        setDocument(loaded);
        setScreen('editor');
      } catch (err) {
        setPendingPdf(null);
        setScreen('home');
        showPdfError(err);
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [pendingPdf, showPdfError]
  );

  // Başka uygulamadan "Paylaş" ile gelen görsel veya PDF (uygulama kapalıyken ya da açıkken).
  useEffect(() => {
    if (!hasShareIntent || busy) return;
    const file = shareIntent.files?.find(
      (item) =>
        item.path &&
        (item.mimeType?.startsWith('image/') ||
          isPdfInput(item.mimeType, item.fileName, item.path))
    );
    resetShareIntent();
    if (!file) {
      setDialog({
        title: 'Desteklenmeyen içerik',
        message: 'Yalnızca fotoğraf veya PDF paylaşabilirsiniz.',
        tone: 'warning',
      });
      return;
    }
    if (isPdfInput(file.mimeType, file.fileName, file.path)) {
      void openPdf(file.path, 'share-intent');
    } else {
      void openInput(file.path, 'share-intent');
    }
  }, [hasShareIntent, shareIntent, busy, openInput, openPdf, resetShareIntent]);

  useEffect(() => {
    if (!error) return;
    resetShareIntent();
    setDialog({
      title: 'Dosya açılamadı',
      message: 'Paylaşılan dosya okunamadı.',
      tone: 'danger',
    });
  }, [error, resetShareIntent]);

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
      setDialog({
        title: 'Galeri açılamadı',
        message: 'Lütfen tekrar deneyin.',
        tone: 'danger',
      });
    }
  }, [openInput]);

  const pickPdf = useCallback(async () => {
    try {
      const uri = await pickPdfFile();
      if (uri) await openPdf(uri, 'pdf-picker');
    } catch {
      setDialog({
        title: 'PDF açılamadı',
        message: 'Lütfen tekrar deneyin.',
        tone: 'danger',
      });
    }
  }, [openPdf]);

  const cancelPdfPicker = useCallback(() => {
    purgeTemporaryFiles();
    setPendingPdf(null);
    setScreen('home');
  }, []);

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
  } else if (screen === 'pdf-pages' && pendingPdf) {
    content = (
      <PdfPagePickerScreen
        pdfUri={pendingPdf.uri}
        pageCount={pendingPdf.pageCount}
        busy={busy}
        onSelectPage={(pageIndex) => void selectPdfPage(pageIndex)}
        onCancel={cancelPdfPicker}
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
        onPdf={() => void pickPdf()}
      />
    );
  }

  const isCamera = screen === 'camera';

  return (
    <Frame backgroundColor={isCamera ? COLORS.bgCameraChrome : COLORS.bgCanvas}>
      <StatusBar style={isCamera ? 'light' : 'dark'} />
      {content}
      <MessageDialog dialog={dialog} onClose={closeDialog} />
    </Frame>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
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
