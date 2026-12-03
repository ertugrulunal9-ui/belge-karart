/**
 * Yeni belgeyi uygulamaya alır (kamera, galeri ya da paylaşım menüsü).
 *
 * 1. Ön işleme (expo-image-manipulator): görüntü yeniden çözülür (telefonun
 *    yön bilgisi uygulanır), uzun kenarı MAX_SIDE'ı aşıyorsa küçültülür ve
 *    meta verisiz JPEG olarak önbelleğe yazılır. Bundan sonraki her şey
 *    (ekran, koordinatlar, karartma) bu dosyanın ham pikselleriyle çalışır.
 * 2. Önbellek temizliği: yeni dosya dışındaki her şey silinir. Böylece ham
 *    fotoğraf (konum EXIF'i taşıyabilir) ve önceki çıktılar hemen gider.
 */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import type { DocumentSource, PixelSize, SourceDocument } from '../types/document';
import { purgeTemporaryFiles } from './cacheManager';

/** GPU doku sınırına (çoğu cihazda 4096+) güvenle sığmak için uzun kenar sınırı. */
export const MAX_SIDE = 4096;
/** Ön işleme kaydı: en yüksek kalite; son çıktı zaten kalite 88 ile yeniden kodlanır. */
export const PREPROCESS_JPEG_COMPRESS = 1;

/** Küçültme gerekiyorsa hedef boyut, gerekmiyorsa `null`. En-boy oranı korunur. */
export function computePreprocessSize(size: PixelSize, maxSide: number = MAX_SIDE): PixelSize | null {
  const { width, height } = size;
  if (!(Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0)) {
    throw new RangeError(`Görüntü boyutu geçersiz: ${width}x${height}`);
  }
  const longSide = Math.max(width, height);
  if (longSide <= maxSide) return null;
  const scale = maxSide / longSide;
  return width >= height
    ? { width: maxSide, height: Math.max(1, Math.round(height * scale)) }
    : { width: Math.max(1, Math.round(width * scale)), height: maxSide };
}

/** Şemasız yolu (`/data/...`) file:// adresine çevirir; şemalı adresi olduğu gibi bırakır. */
export function toFileUri(pathOrUri: string): string {
  return /^[a-z][a-z0-9+.-]*:/i.test(pathOrUri) ? pathOrUri : `file://${pathOrUri}`;
}

export async function preprocessImage(inputUri: string): Promise<{ uri: string; size: PixelSize }> {
  const original = await ImageManipulator.manipulate(inputUri).renderAsync();
  let output = original;
  try {
    const target = computePreprocessSize({ width: original.width, height: original.height });
    if (target) {
      output = await ImageManipulator.manipulate(original).resize(target).renderAsync();
    }
    const saved = await output.saveAsync({
      format: SaveFormat.JPEG,
      compress: PREPROCESS_JPEG_COMPRESS,
    });
    return { uri: saved.uri, size: { width: saved.width, height: saved.height } };
  } finally {
    if (output !== original) output.release();
    original.release();
  }
}

/** Girdiyi ön işler, önbelleği yalnız yeni dosyayı bırakarak temizler. */
export async function loadDocument(
  input: string,
  source: DocumentSource,
  now: number = Date.now()
): Promise<SourceDocument> {
  const { uri, size } = await preprocessImage(toFileUri(input));
  purgeTemporaryFiles([uri]);
  return { uri, size, source, loadedAt: now };
}
