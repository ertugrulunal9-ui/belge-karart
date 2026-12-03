/**
 * Önizleme ölçekleme (saf hesap, Skia'ya bağımlı değil).
 *
 * Ekran görüntüyü zaten küçülterek gösterir; her kutudan sonra tam boy
 * (16 MP'ye kadar) yüzey çizmek gereksiz. Önizleme, belge başına bir kez
 * üretilen küçültülmüş kopyadan çizilir. Durumda saklanan kutular ve gönderilen
 * çıktı hep TAM çözünürlük pikselidir; yalnızca önizleme motoruna giden kutu
 * bu dosyadaki işlevle küçültülmüş uzaya çevrilir.
 */
import type { PixelRect, PixelSize } from '../types/document';

/**
 * Önizlemenin uzun kenar sınırı (piksel). Gerekçe: sahne en çok ~1100 px geniş
 * ve ~1600 px yüksek (1440x3200 telefonda bile uzun kenar < 2000), görüntü
 * `contain` ile sığdığı için ekranda 2048'den fazla piksel gösterilemez.
 * 2048'de bulanıklık olmaz; bellek 4096 kenarlı kaynağa göre dörtte bire iner.
 */
export const PREVIEW_MAX_EDGE = 2048;

function assertPositive(size: PixelSize, label: string): void {
  const { width, height } = size;
  if (!(Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0)) {
    throw new RangeError(`${label} geçersiz: ${width}x${height}`);
  }
}

/**
 * Kaynak boyutundan önizleme boyutunu hesaplar. En-boy oranı korunur; uzun kenar
 * `maxEdge`'i aşmaz, kaynak zaten küçük/eşitse kaynak boyutu aynen döner.
 * Her kenar en az 1 pikseldir.
 */
export function computePreviewSize(source: PixelSize, maxEdge: number = PREVIEW_MAX_EDGE): PixelSize {
  assertPositive(source, 'Kaynak boyutu');
  if (!(Number.isFinite(maxEdge) && maxEdge >= 1)) {
    throw new RangeError(`Önizleme sınırı geçersiz: ${maxEdge}`);
  }
  const longest = Math.max(source.width, source.height);
  if (longest <= maxEdge) return { width: source.width, height: source.height };

  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(source.width * scale)),
    height: Math.max(1, Math.round(source.height * scale)),
  };
}

/**
 * Tek eksende [start, end) aralığını İÇE yuvarlar (başlangıç ceil, bitiş floor)
 * ve [0, limit] içine kırpar. Aralık bir önizleme pikselinden darsa (içe
 * yuvarlayınca boş kalırsa) kutu kaybolmasın diye başlangıcın düştüğü tek
 * pikseli döndürür.
 */
function inwardSpan(start: number, end: number, limit: number): [number, number] {
  // Küçük bir epsilon, ondalık gürültünün (ör. 8.000000001) pikseli kaydırmasını önler.
  const EPS = 1e-9;
  const lo = Math.min(Math.max(Math.ceil(start - EPS), 0), limit);
  const hi = Math.min(Math.max(Math.floor(end + EPS), 0), limit);
  if (hi > lo) return [lo, hi];
  const only = Math.min(Math.max(Math.floor(start + EPS), 0), limit - 1);
  return [only, only + 1];
}

/**
 * Tam çözünürlük piksel kutusunu önizleme piksel uzayına çevirir.
 * İçe yuvarlar (sol/üst ceil, sağ/alt floor), önizleme sınırına kırpar,
 * genişlik ve yükseklik en az 1 olur; sonuç tamsayıdır.
 *
 * Neden içe: önizlemede siyah görünen her piksel, çıktıda da kesinlikle
 * karartılmış olmalı (kullanıcı gizli sandığı şeyi göndermesin). Çıktı en çok
 * bir önizleme pikseli kadar FAZLA karartır, hiçbir zaman eksik değil. Tek
 * istisna, bir önizleme pikselinden dar kutu: görünür kalsın diye 1 piksel çizilir.
 */
export function scaleBoxToPreview(box: PixelRect, source: PixelSize, preview: PixelSize): PixelRect {
  assertPositive(source, 'Kaynak boyutu');
  assertPositive(preview, 'Önizleme boyutu');
  const sx = preview.width / source.width;
  const sy = preview.height / source.height;

  const [left, right] = inwardSpan(box.x * sx, (box.x + box.width) * sx, preview.width);
  const [top, bottom] = inwardSpan(box.y * sy, (box.y + box.height) * sy, preview.height);

  return { x: left, y: top, width: right - left, height: bottom - top };
}
