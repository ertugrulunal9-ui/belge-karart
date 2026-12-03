import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ActionButton, COLORS } from '../ui/ActionButton';
import { MessageDialog } from '../ui/MessageDialog';
import type { DialogContent } from '../ui/MessageDialog';

interface CameraScreenProps {
  /** Çekilen fotoğrafın önbellekteki adresi. */
  onCapture: (uri: string) => void;
  onCancel: () => void;
}

export function CameraScreen({ onCapture, onCancel }: CameraScreenProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [taking, setTaking] = useState(false);
  const [dialog, setDialog] = useState<DialogContent | null>(null);

  if (!permission) return <View style={styles.container} />;

  if (!permission.granted) {
    return (
      <View style={[styles.container, styles.permission]}>
        <Text style={styles.text}>
          Belgeyi çekmek için kamera izni gerekiyor. Fotoğraf yalnızca bu uygulamada işlenir ve
          galeriye kaydedilmez.
        </Text>
        <ActionButton
          label="İzin Ver"
          onPress={() => {
            void requestPermission();
          }}
          disabled={!permission.canAskAgain}
        />
        {!permission.canAskAgain && (
          <Text style={styles.muted}>İzni telefonun Ayarlar bölümünden açabilirsiniz.</Text>
        )}
        <ActionButton label="Vazgeç" variant="secondary" onPress={onCancel} />
      </View>
    );
  }

  const takePicture = async () => {
    if (!cameraRef.current || taking) return;
    setTaking(true);
    try {
      // exif: false → EXIF nesnesi JS'e aktarılmaz; dosya zaten ön işlemede yeniden kodlanır.
      const photo = await cameraRef.current.takePictureAsync({ quality: 1, exif: false });
      onCapture(photo.uri);
    } catch {
      setDialog({ title: 'Fotoğraf çekilemedi', message: 'Lütfen tekrar deneyin.' });
    } finally {
      setTaking(false);
    }
  };

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} facing="back" mode="picture" />
      <View style={styles.actions}>
        <ActionButton label="Vazgeç" variant="secondary" onPress={onCancel} style={styles.flex} />
        <ActionButton label="Çek" onPress={() => void takePicture()} disabled={taking} style={styles.flex} />
      </View>
      <MessageDialog dialog={dialog} onClose={() => setDialog(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  permission: {
    padding: 24,
    gap: 16,
    justifyContent: 'center',
  },
  text: {
    fontSize: 17,
    lineHeight: 24,
    color: COLORS.text,
  },
  muted: {
    fontSize: 15,
    color: COLORS.muted,
  },
  camera: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
  },
  flex: {
    flex: 1,
  },
});
