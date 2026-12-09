import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Linking from 'expo-linking';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';

import { ActionButton } from '../ui/ActionButton';
import { Icon } from '../ui/Icon';
import { MessageDialog } from '../ui/MessageDialog';
import type { DialogContent } from '../ui/MessageDialog';
import { BORDER, COLORS, MIN_TOUCH, RADIUS, SPACE, TYPOGRAPHY } from '../ui/theme';

interface CameraScreenProps {
  /** Çekilen fotoğrafın önbellekteki adresi. */
  onCapture: (uri: string) => void;
  onCancel: () => void;
}

/** ISO/IEC 7810 ID-1 (T.C. Kimlik / Ehliyet / Banka Kartı) en-boy oranı. */
const ID1_ASPECT = 1.586;

export function CameraScreen({ onCapture, onCancel }: CameraScreenProps) {
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [taking, setTaking] = useState(false);
  const [torch, setTorch] = useState(false);
  const [stageWidth, setStageWidth] = useState(0);
  const [dialog, setDialog] = useState<DialogContent | null>(null);

  // Ayarlar'dan dönüldüğünde kamera iznini otomatik tazele.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void getPermission();
      }
    });
    return () => sub.remove();
  }, [getPermission]);

  if (!permission) return <View style={styles.darkContainer} />;

  if (!permission.granted) {
    const permanentlyDenied = !permission.canAskAgain;
    return (
      <View style={styles.permissionScreen}>
        <View style={styles.permissionCard}>
          <View style={styles.permissionIcon}>
            <Icon name="camera" size={24} color={COLORS.accentTrust} />
          </View>
          <Text style={styles.permissionTitle} accessibilityRole="header">
            {permanentlyDenied ? 'Kamera izni kapalı' : 'Kamera izni gerekli'}
          </Text>
          <Text style={styles.permissionBody}>
            {permanentlyDenied
              ? 'Ayarlar → İzinler bölümünden Kamerayı açıp geri dönebilirsiniz.'
              : 'Belge fotoğrafı yalnızca cihazınızda işlenir ve galeriye kaydedilmez.'}
          </Text>
          <View style={styles.permissionActions}>
            {permanentlyDenied ? (
              <ActionButton
                label="Ayarları Aç"
                variant="primary"
                onPress={() => {
                  void Linking.openSettings();
                }}
              />
            ) : (
              <ActionButton
                label="İzin Ver"
                variant="primary"
                onPress={() => {
                  void requestPermission();
                }}
              />
            )}
            <ActionButton label="Vazgeç" variant="secondary" onPress={onCancel} />
          </View>
        </View>
      </View>
    );
  }

  const onStageLayout = (event: LayoutChangeEvent) => {
    setStageWidth(event.nativeEvent.layout.width);
  };

  const guideWidth = stageWidth > 0 ? Math.min(stageWidth - 40, 360) : 0;
  const guideHeight = guideWidth > 0 ? Math.round(guideWidth / ID1_ASPECT) : 0;

  const takePicture = async () => {
    if (!cameraRef.current || taking) return;
    setTaking(true);
    try {
      // exif: false → EXIF nesnesi JS'e aktarılmaz; dosya zaten ön işlemede yeniden kodlanır.
      const photo = await cameraRef.current.takePictureAsync({ quality: 1, exif: false });
      onCapture(photo.uri);
    } catch {
      setDialog({
        title: 'Fotoğraf çekilemedi',
        message: 'Lütfen tekrar deneyin.',
        tone: 'danger',
      });
    } finally {
      setTaking(false);
    }
  };

  return (
    <View style={styles.darkContainer}>
      <View style={styles.topBar}>
        <View style={styles.topSpacer} />
        <Text style={styles.topInstruction} numberOfLines={2}>
          Belgeyi çerçeveye hizalayın
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={torch ? 'Işığı kapat' : 'Işığı aç'}
          accessibilityState={{ selected: torch }}
          onPress={() => setTorch((prev) => !prev)}
          style={({ pressed }) => [styles.torchBtn, pressed && styles.darkBtnPressed]}
        >
          <Icon
            name={torch ? 'flash' : 'flashOff'}
            size={18}
            color={torch ? COLORS.accentTrustOnDark : COLORS.inkOnDark}
          />
          <Text style={[styles.torchLabel, torch && styles.torchLabelActive]}>
            {torch ? 'Açık' : 'Işık'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.stage} onLayout={onStageLayout}>
        <CameraView
          ref={cameraRef}
          style={styles.camera}
          facing="back"
          mode="picture"
          enableTorch={torch}
        />

        {guideWidth > 0 && (
          <View style={styles.overlayRoot} pointerEvents="none">
            <View style={styles.scrimBlock} />
            <View style={styles.guideRow}>
              <View style={styles.scrimSide} />
              <View style={[styles.guideBox, { width: guideWidth, height: guideHeight }]}>
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
              </View>
              <View style={styles.scrimSide} />
            </View>
            <View style={styles.scrimBottom}>
              <Text style={styles.guideHint}>Kimlik ve kartlar için kılavuz</Text>
            </View>
          </View>
        )}
      </View>

      <View style={styles.bottomBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Vazgeç"
          onPress={onCancel}
          style={({ pressed }) => [styles.cancelBtn, pressed && styles.darkBtnPressed]}
        >
          <Icon name="close" size={18} color={COLORS.inkOnDark} />
          <Text style={styles.cancelLabel}>Vazgeç</Text>
        </Pressable>

        <View style={styles.shutterWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fotoğraf Çek"
            accessibilityState={{ disabled: taking, busy: taking }}
            disabled={taking}
            onPress={() => void takePicture()}
            style={({ pressed }) => [
              styles.shutterOuter,
              pressed && !taking && styles.shutterPressed,
              taking && styles.shutterDisabled,
            ]}
          >
            <View style={styles.shutterInner}>
              {taking && <ActivityIndicator size="small" color={COLORS.inkPrimary} />}
            </View>
          </Pressable>
          <Text style={styles.shutterLabel}>Çek</Text>
        </View>

        <View style={styles.bottomSpacer} />
      </View>

      <MessageDialog dialog={dialog} onClose={() => setDialog(null)} />
    </View>
  );
}

const CORNER_ARM = 24;
const CORNER_WIDTH = 3;

const styles = StyleSheet.create({
  darkContainer: {
    flex: 1,
    backgroundColor: COLORS.bgCameraChrome,
  },
  permissionScreen: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
    padding: SPACE.xxl,
    justifyContent: 'center',
  },
  permissionCard: {
    backgroundColor: COLORS.bgSurface,
    borderRadius: RADIUS.xl,
    borderWidth: BORDER.hairline,
    borderColor: COLORS.borderSubtle,
    padding: SPACE.xxl,
    gap: SPACE.md,
  },
  permissionIcon: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentTrustSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionTitle: {
    ...TYPOGRAPHY.title,
    color: COLORS.inkPrimary,
  },
  permissionBody: {
    ...TYPOGRAPHY.body,
    color: COLORS.inkSecondary,
  },
  permissionActions: {
    gap: 10,
    marginTop: SPACE.sm,
  },
  topBar: {
    height: 64,
    paddingHorizontal: SPACE.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bgCameraChrome,
  },
  topSpacer: {
    width: 72,
  },
  topInstruction: {
    ...TYPOGRAPHY.bodyCompact,
    color: 'rgba(244, 243, 239, 0.88)',
    textAlign: 'center',
    flex: 1,
  },
  torchBtn: {
    minWidth: 72,
    minHeight: MIN_TOUCH,
    paddingHorizontal: SPACE.sm,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  torchLabel: {
    ...TYPOGRAPHY.chip,
    color: COLORS.inkOnDark,
  },
  torchLabelActive: {
    color: COLORS.accentTrustOnDark,
    fontWeight: '600',
  },
  darkBtnPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  stage: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#000000',
  },
  camera: {
    flex: 1,
  },
  overlayRoot: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  scrimBlock: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
  },
  guideRow: {
    flexDirection: 'row',
  },
  scrimSide: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
  },
  guideBox: {
    borderWidth: BORDER.hairline,
    borderColor: 'rgba(255, 255, 255, 0.30)',
    borderRadius: RADIUS.md,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: CORNER_ARM,
    height: CORNER_ARM,
    borderColor: '#FFFFFF',
  },
  cornerTL: {
    top: -1,
    left: -1,
    borderTopWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderTopLeftRadius: RADIUS.md,
  },
  cornerTR: {
    top: -1,
    right: -1,
    borderTopWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderTopRightRadius: RADIUS.md,
  },
  cornerBL: {
    bottom: -1,
    left: -1,
    borderBottomWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderBottomLeftRadius: RADIUS.md,
  },
  cornerBR: {
    bottom: -1,
    right: -1,
    borderBottomWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderBottomRightRadius: RADIUS.md,
  },
  scrimBottom: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
    alignItems: 'center',
    paddingTop: SPACE.md,
  },
  guideHint: {
    ...TYPOGRAPHY.badge,
    fontWeight: '500',
    letterSpacing: 0,
    color: 'rgba(244, 243, 239, 0.78)',
  },
  bottomBar: {
    height: 112,
    paddingHorizontal: SPACE.lg,
    backgroundColor: COLORS.bgCameraChrome,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cancelBtn: {
    minWidth: 88,
    minHeight: MIN_TOUCH,
    paddingHorizontal: SPACE.sm,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  cancelLabel: {
    ...TYPOGRAPHY.cta,
    fontSize: 15,
    color: COLORS.inkOnDark,
  },
  shutterWrap: {
    alignItems: 'center',
    gap: 4,
  },
  shutterOuter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterPressed: {
    transform: [{ scale: 0.94 }],
  },
  shutterDisabled: {
    opacity: 0.5,
  },
  shutterLabel: {
    ...TYPOGRAPHY.badge,
    color: COLORS.inkOnDark,
  },
  bottomSpacer: {
    width: 88,
  },
});
