import { Canvas, Image, Rect, matchFont } from '@shopify/react-native-skia';
import type { SkImage } from '@shopify/react-native-skia';
import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, Text, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { computeContainLayout, rectFromPoints, screenRectToPixelRect } from '../core/coordinates';
import type { ContainLayout, ScreenPoint, ScreenRect, ScreenSize } from '../core/coordinates';
import { canUndo, createEditorState, editorReducer } from '../core/editorState';
import { decodeImage, downscaleForPreview, exportRedactedDocument, renderRedacted } from '../core/redactionEngine';
import { scaleBoxToPreview } from '../core/previewScale';
import { buildWatermarkText } from '../core/watermarkLayout';
import type { RedactionDocument, SourceDocument } from '../types/document';
import { ActionButton, COLORS } from '../ui/ActionButton';
import { MessageDialog } from '../ui/MessageDialog';
import type { DialogContent } from '../ui/MessageDialog';
import { WatermarkPicker } from '../ui/WatermarkPicker';

interface EditorScreenProps {
  document: SourceDocument;
  onClose: () => void;
}

export function EditorScreen({ document, onClose }: EditorScreenProps) {
  const [state, dispatch] = useReducer(editorReducer, undefined, () => createEditorState());
  const [source, setSource] = useState<SkImage | null>(null);
  const [viewSize, setViewSize] = useState<ScreenSize | null>(null);
  const [draft, setDraft] = useState<ScreenRect | null>(null);
  const [sending, setSending] = useState(false);
  const [dialog, setDialog] = useState<DialogContent | null>(null);

  const startRef = useRef<ScreenPoint | null>(null);
  const draftRef = useRef<ScreenRect | null>(null);
  const layoutRef = useRef<ContainLayout | null>(null);
  const sendingRef = useRef(false);
  const nextId = useRef(1);

  // Telefonun kendi yazı tipi (internet gerekmez). Boyutu motor ayarlar.
  const font = useMemo(
    () => matchFont({ fontFamily: 'sans-serif', fontWeight: 'bold', fontSize: 16 }),
    []
  );

  // Ekranda ve çıktıda aynı dosya, aynı çözücü: görülen = gönderilen.
  useEffect(() => {
    let alive = true;
    new File(document.uri)
      .bytes()
      .then((bytes) => {
        if (alive) setSource(decodeImage(bytes));
      })
      .catch(() => {
        if (!alive) return;
        // Pencere editörün içinde durur; düzenleyici ancak "Tamam"/geri ile kapanır.
        setDialog({
          title: 'Görsel açılamadı',
          message: 'Lütfen başka bir görsel deneyin.',
          buttons: [{ label: 'Tamam', onPress: onClose }],
          onCancel: onClose,
        });
      });
    return () => {
      alive = false;
    };
  }, [document.uri, onClose]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [onClose]);

  const { boxes, watermark } = state.present;
  const watermarkText = useMemo(() => buildWatermarkText(watermark, new Date()), [watermark]);

  // Önizleme kaynağı: belge başına BİR kez küçültülür (kaynak zaten küçükse kaynağın kendisi).
  // Gönderilen çıktı bundan etkilenmez; tam çözünürlük dosyadan ayrıca üretilir.
  const previewSource = useMemo(() => {
    if (!source) return null;
    try {
      return downscaleForPreview(source);
    } catch {
      return null;
    }
  }, [source]);

  useEffect(
    () => () => {
      // Kaynağın kendisi kullanıldıysa onu burada dispose etme.
      if (previewSource && previewSource !== source) previewSource.dispose();
    },
    [previewSource, source]
  );

  // Önizleme, gönderilecek çıktıyı üreten motorun kendisiyle (küçük kopyada) çizilir;
  // kutular önizleme piksel uzayına içe yuvarlanarak ölçeklenir (önizlemede siyah = çıktıda kesin siyah).
  const preview = useMemo(() => {
    if (!previewSource) return null;
    try {
      const previewSize = { width: previewSource.width(), height: previewSource.height() };
      return renderRedacted(
        previewSource,
        boxes.map((box) => scaleBoxToPreview(box.rect, document.size, previewSize)),
        watermarkText ? { text: watermarkText, font } : null
      );
    } catch {
      return null;
    }
  }, [previewSource, boxes, watermarkText, font, document.size]);

  useEffect(() => () => preview?.dispose(), [preview]);

  const layout = useMemo(
    () =>
      viewSize && viewSize.width > 0 && viewSize.height > 0
        ? computeContainLayout(viewSize, document.size)
        : null,
    [viewSize, document.size]
  );
  layoutRef.current = layout;
  sendingRef.current = sending;

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setViewSize({ width, height });
  }, []);

  const pan = usePanGesture({
    minDistance: 2,
    onBegin: (event) => {
      startRef.current = sendingRef.current ? null : { x: event.x, y: event.y };
    },
    onUpdate: (event) => {
      const start = startRef.current;
      if (!start) return;
      const rect = rectFromPoints(start, { x: event.x, y: event.y });
      draftRef.current = rect;
      setDraft(rect);
    },
    onDeactivate: (event) => {
      const rect = draftRef.current;
      const currentLayout = layoutRef.current;
      if (event.canceled || !rect || !currentLayout) return;
      const pixelRect = screenRectToPixelRect(rect, currentLayout);
      if (pixelRect) {
        dispatch({ type: 'addBox', id: `kutu-${nextId.current}`, rect: pixelRect });
        nextId.current += 1;
      }
    },
    onFinalize: () => {
      startRef.current = null;
      draftRef.current = null;
      setDraft(null);
    },
  });

  const send = async () => {
    setSending(true);
    try {
      const doc: RedactionDocument = { source: document, boxes, watermark };
      const exported = await exportRedactedDocument(doc, font);
      // Çıktı burada silinmez: alıcı uygulama dosyayı henüz okumamış olabilir.
      await Sharing.shareAsync(exported.uri, {
        mimeType: 'image/jpeg',
        dialogTitle: 'Temizlenmiş belgeyi gönder',
      });
    } catch {
      setDialog({ title: 'Gönderilemedi', message: 'Belge hazırlanamadı. Lütfen tekrar deneyin.' });
    } finally {
      setSending(false);
    }
  };

  const confirmAndSend = () => {
    if (boxes.length > 0) {
      void send();
      return;
    }
    setDialog({
      title: 'Karartma yok',
      message: 'Hiçbir alan karartılmadı. Yine de gönderilsin mi?',
      buttons: [
        { label: 'Vazgeç', variant: 'secondary', onPress: () => {} },
        { label: 'Gönder', variant: 'primary', onPress: () => void send() },
      ],
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <ActionButton label="Kapat" variant="secondary" onPress={onClose} disabled={sending} />
        <Text style={styles.hint} numberOfLines={2}>
          Gizlenecek alanın üzerinde parmağınızı sürükleyin.
        </Text>
        <ActionButton
          label="Geri Al"
          variant="secondary"
          onPress={() => dispatch({ type: 'undo' })}
          disabled={!canUndo(state) || sending}
        />
      </View>

      <GestureDetector gesture={pan}>
        <View style={styles.stage} onLayout={onLayout} collapsable={false}>
          {viewSize && layout && preview ? (
            <Canvas style={{ width: viewSize.width, height: viewSize.height }}>
              <Image
                image={preview}
                x={layout.offsetX}
                y={layout.offsetY}
                width={layout.displayWidth}
                height={layout.displayHeight}
                fit="fill"
              />
              {draft && (
                <Rect
                  x={draft.x}
                  y={draft.y}
                  width={draft.width}
                  height={draft.height}
                  color="rgba(0, 0, 0, 0.55)"
                />
              )}
            </Canvas>
          ) : (
            <View style={styles.center}>
              {source && !preview ? (
                <Text style={styles.hint}>Önizleme oluşturulamadı.</Text>
              ) : (
                <ActivityIndicator size="large" color={COLORS.primary} />
              )}
            </View>
          )}
        </View>
      </GestureDetector>

      <WatermarkPicker
        value={watermark}
        onChange={(next) => dispatch({ type: 'setWatermark', watermark: next })}
        disabled={sending}
      />

      <View style={styles.footer}>
        <ActionButton
          label={sending ? 'Hazırlanıyor…' : 'Temizle ve Gönder'}
          onPress={confirmAndSend}
          disabled={sending || !preview}
        />
      </View>

      <MessageDialog dialog={dialog} onClose={() => setDialog(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  hint: {
    flex: 1,
    fontSize: 14,
    color: COLORS.muted,
    textAlign: 'center',
  },
  stage: {
    flex: 1,
    backgroundColor: '#2B2C2E',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    padding: 16,
  },
});
