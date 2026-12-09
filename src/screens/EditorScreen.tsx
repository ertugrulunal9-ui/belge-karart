import { Canvas, Image, Rect, matchFont } from '@shopify/react-native-skia';
import type { SkImage } from '@shopify/react-native-skia';
import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';

import {
  computeContainLayout,
  findBoxAtPoint,
  pixelRectToScreenRect,
  rectFromPoints,
  screenRectToPixelRect,
} from '../core/coordinates';
import type { ContainLayout, ScreenPoint, ScreenRect, ScreenSize } from '../core/coordinates';
import { canUndo, createEditorState, editorReducer } from '../core/editorState';
import { scaleBoxToPreview } from '../core/previewScale';
import {
  decodeImage,
  downscaleForPreview,
  exportRedactedDocument,
  renderRedacted,
} from '../core/redactionEngine';
import { buildWatermarkText } from '../core/watermarkLayout';
import type { RedactionDocument, SourceDocument } from '../types/document';
import { ActionButton } from '../ui/ActionButton';
import { Icon } from '../ui/Icon';
import { MessageDialog } from '../ui/MessageDialog';
import type { DialogContent } from '../ui/MessageDialog';
import { BORDER, COLORS, MIN_TOUCH, RADIUS, SPACE, TYPOGRAPHY } from '../ui/theme';
import { WatermarkPicker } from '../ui/WatermarkPicker';

interface EditorScreenProps {
  document: SourceDocument;
  onClose: () => void;
}

const MIN_DRAFT_EDGE_DP = 8;
const MIN_DRAFT_AREA_DP = 36;
const TOAST_DURATION_MS = 4000;

export function EditorScreen({ document, onClose }: EditorScreenProps) {
  const [state, dispatch] = useReducer(editorReducer, undefined, () => createEditorState());
  const [previewSource, setPreviewSource] = useState<SkImage | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [viewSize, setViewSize] = useState<ScreenSize | null>(null);
  const [draft, setDraft] = useState<ScreenRect | null>(null);
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [dialog, setDialog] = useState<DialogContent | null>(null);

  const startRef = useRef<ScreenPoint | null>(null);
  const draftRef = useRef<ScreenRect | null>(null);
  const layoutRef = useRef<ContainLayout | null>(null);
  const sendingRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(1);

  const { boxes, watermark } = state.present;
  const boxesRef = useRef(boxes);
  boxesRef.current = boxes;

  // Telefonun kendi yazı tipi (internet gerekmez). Boyutu motor ayarlar.
  const font = useMemo(
    () => matchFont({ fontFamily: 'sans-serif', fontWeight: 'bold', fontSize: 16 }),
    []
  );

  // Belge başına BİR kez önizleme kopyası üretilir; tam çözünürlüklü SkImage
  // bellek baskısını kesmek için hemen serbest bırakılır (export dosyadan çözer).
  useEffect(() => {
    let alive = true;
    setPreviewSource(null);
    setLoadFailed(false);

    new File(document.uri)
      .bytes()
      .then((bytes) => {
        const decoded = decodeImage(bytes);
        let scaled: SkImage;
        try {
          scaled = downscaleForPreview(decoded);
        } catch (err) {
          decoded?.dispose?.();
          throw err;
        }
        if (scaled !== decoded) {
          decoded?.dispose?.();
        }
        if (!alive) {
          scaled?.dispose?.();
          return;
        }
        setPreviewSource(scaled);
      })
      .catch(() => {
        if (!alive) return;
        setLoadFailed(true);
        setDialog({
          title: 'Görsel açılamadı',
          message: 'Lütfen başka bir görsel deneyin.',
          tone: 'danger',
          buttons: [{ label: 'Tamam', onPress: onClose }],
          onCancel: onClose,
        });
      });
    return () => {
      alive = false;
    };
  }, [document.uri, onClose]);

  useEffect(
    () => () => {
      previewSource?.dispose?.();
    },
    [previewSource]
  );

  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    []
  );

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [onClose]);

  const watermarkText = useMemo(() => buildWatermarkText(watermark, new Date()), [watermark]);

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

  useEffect(() => () => preview?.dispose?.(), [preview]);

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
    minDistance: 6,
    onBegin: (event) => {
      startRef.current = sendingRef.current ? null : { x: event.x, y: event.y };
    },
    onActivate: () => {
      setSelectedBoxId(null);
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
      if (
        (rect.width < MIN_DRAFT_EDGE_DP && rect.height < MIN_DRAFT_EDGE_DP) ||
        rect.width * rect.height < MIN_DRAFT_AREA_DP
      ) {
        return;
      }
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

  const tap = useTapGesture({
    maxDuration: 250,
    maxDistance: 8,
    onActivate: (event) => {
      if (sendingRef.current || !layoutRef.current) return;
      const hit = findBoxAtPoint(
        { x: event.x, y: event.y },
        boxesRef.current,
        layoutRef.current,
        12
      );
      setSelectedBoxId(hit ? hit.id : null);
    },
  });

  const gesture = useExclusiveGestures(pan, tap);

  const selectedBox = useMemo(
    () => (selectedBoxId ? boxes.find((b) => b.id === selectedBoxId) ?? null : null),
    [boxes, selectedBoxId]
  );

  const selectedScreenRect = useMemo(
    () => (selectedBox && layout ? pixelRectToScreenRect(selectedBox.rect, layout) : null),
    [selectedBox, layout]
  );

  const showTrustToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastVisible(true);
    toastTimerRef.current = setTimeout(() => {
      setToastVisible(false);
    }, TOAST_DURATION_MS);
  }, []);

  const send = async () => {
    setSelectedBoxId(null);
    setSending(true);
    try {
      // Skia kodlaması senkron olduğu için "Hazırlanıyor…" durumunun boyanmasını bekle.
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      const doc: RedactionDocument = { source: document, boxes, watermark };
      const exported = await exportRedactedDocument(doc, font);
      // Çıktı burada silinmez: alıcı uygulama dosyayı henüz okumamış olabilir.
      await Sharing.shareAsync(exported.uri, {
        mimeType: 'image/jpeg',
        dialogTitle: 'Karartılmış belgeyi gönder',
      });
      showTrustToast();
    } catch {
      setDialog({
        title: 'Gönderilemedi',
        message: 'Belge hazırlanamadı. Lütfen tekrar deneyin.',
        tone: 'danger',
      });
    } finally {
      setSending(false);
    }
  };

  const confirmAndSend = () => {
    if (boxes.length > 0) {
      void send();
      return;
    }
    const message =
      watermark.kind !== 'none'
        ? 'Belgede siyah karartma kutusu yok. Yalnızca filigran ve EXIF temizliğiyle göndermek istiyor musunuz?'
        : 'Belgede karartma ve filigran yok. Yalnızca konum ve cihaz verisi (EXIF) temizlenerek gönderilsin mi?';
    setDialog({
      title: 'Hiçbir alan karartılmadı',
      message,
      tone: 'warning',
      buttons: [
        { label: 'Karartmaya Dön', variant: 'primary', onPress: () => {} },
        { label: 'Karartmadan Gönder', variant: 'secondary', onPress: () => void send() },
      ],
    });
  };

  const handleUndo = () => {
    setSelectedBoxId(null);
    dispatch({ type: 'undo' });
  };

  const handleDeleteSelected = () => {
    if (!selectedBox) return;
    dispatch({ type: 'removeBox', id: selectedBox.id });
    setSelectedBoxId(null);
  };

  return (
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <ActionButton
          label="Kapat"
          variant="toolbar"
          icon="close"
          onPress={onClose}
          disabled={sending}
        />
        <Text style={styles.toolbarCenter} numberOfLines={2}>
          {boxes.length === 0 ? 'Karartmak için sürükleyin' : `${boxes.length} alan karartıldı`}
        </Text>
        <ActionButton
          label="Geri Al"
          variant="toolbar"
          icon="undo"
          onPress={handleUndo}
          disabled={!canUndo(state) || sending}
        />
      </View>

      <View style={styles.stageWrap}>
        <GestureDetector gesture={gesture}>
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
                {selectedScreenRect && (
                  <Rect
                    x={selectedScreenRect.x}
                    y={selectedScreenRect.y}
                    width={selectedScreenRect.width}
                    height={selectedScreenRect.height}
                    style="stroke"
                    strokeWidth={2.5}
                    color={COLORS.selectedBoxStroke}
                  />
                )}
                {draft && (
                  <>
                    <Rect
                      x={draft.x}
                      y={draft.y}
                      width={draft.width}
                      height={draft.height}
                      color={COLORS.draftFill}
                    />
                    <Rect
                      x={draft.x}
                      y={draft.y}
                      width={draft.width}
                      height={draft.height}
                      style="stroke"
                      strokeWidth={3}
                      color={COLORS.draftStrokeOuter}
                    />
                    {draft.width > 3 && draft.height > 3 && (
                      <Rect
                        x={draft.x + 1.5}
                        y={draft.y + 1.5}
                        width={draft.width - 3}
                        height={draft.height - 3}
                        style="stroke"
                        strokeWidth={2}
                        color={COLORS.draftStrokeInner}
                      />
                    )}
                  </>
                )}
              </Canvas>
            ) : (
              <View style={styles.center}>
                {(previewSource && !preview) || loadFailed ? (
                  <Text style={styles.errorStageText}>Önizleme oluşturulamadı.</Text>
                ) : (
                  <ActivityIndicator size="large" color={COLORS.inkOnDark} />
                )}
              </View>
            )}
          </View>
        </GestureDetector>

        {toastVisible && (
          <View style={styles.toastBanner} accessibilityLiveRegion="polite">
            <Icon name="check" size={16} color={COLORS.inkOnTrust} />
            <Text style={styles.toastText}>
              Temiz kopya hazırlandı · EXIF silindi, galeriye kaydedilmedi
            </Text>
          </View>
        )}

        {selectedBox && !sending && (
          <View style={styles.deleteBar}>
            <ActionButton
              label="Seçili Kutuyu Sil"
              variant="danger"
              icon="trash"
              onPress={handleDeleteSelected}
              style={styles.deleteBtn}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Seçimi kapat"
              onPress={() => setSelectedBoxId(null)}
              style={({ pressed }) => [styles.dismissSelectBtn, pressed && styles.dismissSelectPressed]}
            >
              <Icon name="close" size={18} color={COLORS.inkOnDark} />
            </Pressable>
          </View>
        )}
      </View>

      <View style={styles.controlDock}>
        <WatermarkPicker
          value={watermark}
          onChange={(next) => dispatch({ type: 'setWatermark', watermark: next })}
          disabled={sending}
        />

        <View style={styles.footer}>
          <ActionButton
            label={sending ? 'Hazırlanıyor…' : 'Temizle ve Gönder'}
            variant="trust"
            icon="shield"
            loading={sending}
            onPress={confirmAndSend}
            disabled={!preview}
          />
          <Text style={styles.footerCaption}>EXIF silinir · Galeriye kaydedilmez</Text>
        </View>
      </View>

      <MessageDialog dialog={dialog} onClose={() => setDialog(null)} />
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
  toolbarCenter: {
    ...TYPOGRAPHY.chip,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    flex: 1,
    color: COLORS.inkPrimary,
    textAlign: 'center',
  },
  stageWrap: {
    flex: 1,
    position: 'relative',
    backgroundColor: COLORS.bgEditorStage,
  },
  stage: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorStageText: {
    ...TYPOGRAPHY.bodyCompact,
    color: COLORS.inkOnDarkMuted,
  },
  toastBanner: {
    position: 'absolute',
    top: SPACE.md,
    left: SPACE.lg,
    right: SPACE.lg,
    backgroundColor: COLORS.accentTrust,
    borderRadius: RADIUS.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    elevation: 6,
  },
  toastText: {
    ...TYPOGRAPHY.badge,
    letterSpacing: 0,
    color: COLORS.inkOnTrust,
    flex: 1,
  },
  deleteBar: {
    position: 'absolute',
    bottom: SPACE.md,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    backgroundColor: COLORS.bgCameraChrome,
    borderRadius: RADIUS.lg,
    borderWidth: BORDER.hairline,
    borderColor: COLORS.borderOnDark,
    padding: 4,
    elevation: 6,
  },
  deleteBtn: {
    paddingHorizontal: SPACE.lg,
  },
  dismissSelectBtn: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissSelectPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  controlDock: {
    backgroundColor: COLORS.bgSurface,
    borderTopWidth: BORDER.hairline,
    borderTopColor: COLORS.borderSubtle,
  },
  footer: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.xs,
    paddingBottom: SPACE.md,
    gap: 6,
  },
  footerCaption: {
    ...TYPOGRAPHY.badge,
    fontWeight: '400',
    letterSpacing: 0,
    color: COLORS.inkTertiary,
    textAlign: 'center',
  },
});
