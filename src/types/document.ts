/**
 * Belge düzenleme akışının ortak tipleri.
 *
 * Koordinat kuralı: Kalıcı olarak saklanan her dikdörtgen HAM PİKSEL
 * uzayındadır (ön işleme sonrası görüntünün gerçek pikselleri, orijin sol üst).
 * Ekran dp değerleri yalnızca jest anında kullanılır ve hemen ham piksele
 * çevrilir (bkz. src/core/coordinates.ts, Faz 2+).
 */

/** Belgenin uygulamaya giriş yolu. */
export type DocumentSource = 'camera' | 'gallery' | 'pdf-picker' | 'share-intent';

/** Piksel cinsinden boyut. */
export interface PixelSize {
  width: number;
  height: number;
}

/** Ham piksel uzayında eksen hizalı dikdörtgen. */
export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Kullanıcının çizdiği tek bir karartma kutusu. */
export interface RedactionBox {
  id: string;
  rect: PixelRect;
}

/** Hazır filigran bağlamları (etiketler arayüzde Türkçe gösterilir). */
export type WatermarkPreset = 'real-estate' | 'car-rental' | 'payment-proof' | 'verification';

export type Watermark =
  | { kind: 'none' }
  | { kind: 'preset'; preset: WatermarkPreset }
  | { kind: 'custom'; text: string };

/**
 * Ön işlemden geçmiş, düzenlemeye hazır kaynak görüntü.
 * `uri` her zaman uygulamanın önbellek klasöründeki bir file:// adresidir.
 */
export interface SourceDocument {
  uri: string;
  size: PixelSize;
  source: DocumentSource;
  loadedAt: number;
}

/** Düzenleme ekranının tuttuğu belge durumu. */
export interface RedactionDocument {
  source: SourceDocument;
  boxes: RedactionBox[];
  watermark: Watermark;
}

/** Pikselleri ezilip yeniden kodlanmış, paylaşıma hazır JPEG. */
export interface ExportedImage {
  uri: string;
  size: PixelSize;
  createdAt: number;
}
