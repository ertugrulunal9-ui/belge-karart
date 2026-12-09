/**
 * Ekran (dp) ↔ ham piksel dönüşümleri.
 *
 * Görüntü görünüm alanına `contain` ile yerleşir: en-boy oranı korunur, tamamı
 * görünür, artan alan iki yanda (veya altta/üstte) eşit boşluk olarak kalır.
 * "Ham piksel", ön işleme sonrası (EXIF yönü uygulanmış) görüntünün gerçek
 * pikselidir. Skia tuvali ve jestler aynı dp biriminde çalıştığı için cihazın
 * PixelRatio değeri hesaba girmez.
 *
 * Güvenlik kuralı: Ekrandan gelen karartma kutusu ham piksele DIŞA yuvarlanır
 * (sol/üst aşağı, sağ/alt yukarı). Kutu kenarında yarım kalan piksel satırı
 * da karartılır; yuvarlama yüzünden açıkta piksel kalmaz.
 */
import type { PixelRect, PixelSize, RedactionBox } from '../types/document';

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface ScreenSize {
  width: number;
  height: number;
}

export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Ham piksel uzayında (yuvarlanmamış) nokta. */
export interface PixelPoint {
  x: number;
  y: number;
}

export interface ContainLayout {
  /** Bir ham pikselin dp karşılığı. */
  scale: number;
  /** Görüntünün görünüm içindeki sol üst köşesi (dp). */
  offsetX: number;
  offsetY: number;
  /** Görüntünün ekranda kapladığı boyut (dp). */
  displayWidth: number;
  displayHeight: number;
  image: PixelSize;
}

function assertPositiveSize(size: { width: number; height: number }, label: string): void {
  const { width, height } = size;
  if (!(Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0)) {
    throw new RangeError(`${label} geçersiz: ${width}x${height}`);
  }
}

export function computeContainLayout(view: ScreenSize, image: PixelSize): ContainLayout {
  assertPositiveSize(view, 'Görünüm boyutu');
  assertPositiveSize(image, 'Görüntü boyutu');

  const scale = Math.min(view.width / image.width, view.height / image.height);
  const displayWidth = image.width * scale;
  const displayHeight = image.height * scale;

  return {
    scale,
    offsetX: (view.width - displayWidth) / 2,
    offsetY: (view.height - displayHeight) / 2,
    displayWidth,
    displayHeight,
    image: { width: image.width, height: image.height },
  };
}

/** Ekran noktasını ham piksele çevirir. Sınırlama yapmaz; görüntü dışı da olabilir. */
export function screenToPixel(point: ScreenPoint, layout: ContainLayout): PixelPoint {
  return {
    x: (point.x - layout.offsetX) / layout.scale,
    y: (point.y - layout.offsetY) / layout.scale,
  };
}

export function pixelToScreen(point: PixelPoint, layout: ContainLayout): ScreenPoint {
  return {
    x: point.x * layout.scale + layout.offsetX,
    y: point.y * layout.scale + layout.offsetY,
  };
}

/** Sürükleme başlangıç ve bitişinden, yönü ne olursa olsun pozitif boyutlu dikdörtgen. */
export function rectFromPoints(a: ScreenPoint, b: ScreenPoint): ScreenRect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Ekrandaki (dp) karartma kutusunu ham piksel dikdörtgenine çevirir.
 * Görüntü sınırına kırpar ve dışa yuvarlar. Kutu görüntüyle hiç kesişmiyorsa
 * ya da alanı sıfırsa (dokunup bırakma) `null` döner.
 */
export function screenRectToPixelRect(rect: ScreenRect, layout: ContainLayout): PixelRect | null {
  const { width: imageWidth, height: imageHeight } = layout.image;

  const a = screenToPixel({ x: rect.x, y: rect.y }, layout);
  const b = screenToPixel({ x: rect.x + rect.width, y: rect.y + rect.height }, layout);

  const left = clamp(Math.min(a.x, b.x), 0, imageWidth);
  const right = clamp(Math.max(a.x, b.x), 0, imageWidth);
  const top = clamp(Math.min(a.y, b.y), 0, imageHeight);
  const bottom = clamp(Math.max(a.y, b.y), 0, imageHeight);

  if (!(right > left && bottom > top)) return null;

  const x = Math.floor(left);
  const y = Math.floor(top);
  return {
    x,
    y,
    width: Math.ceil(right) - x,
    height: Math.ceil(bottom) - y,
  };
}

/** Ham piksel dikdörtgenini tuvalde çizmek için ekran (dp) dikdörtgenine çevirir. */
export function pixelRectToScreenRect(rect: PixelRect, layout: ContainLayout): ScreenRect {
  const topLeft = pixelToScreen({ x: rect.x, y: rect.y }, layout);
  return {
    x: topLeft.x,
    y: topLeft.y,
    width: rect.width * layout.scale,
    height: rect.height * layout.scale,
  };
}

/**
 * Ekrandaki (dp) dokunuş noktasının altında kalan en üstteki karartma kutusunu döndürür.
 * Parmakla küçük kutular da seçilebilsin diye `hitSlopDp` toleransı eklenir.
 */
export function findBoxAtPoint(
  point: ScreenPoint,
  boxes: readonly RedactionBox[],
  layout: ContainLayout,
  hitSlopDp: number = 12
): RedactionBox | null {
  for (let i = boxes.length - 1; i >= 0; i -= 1) {
    const box = boxes[i];
    const sr = pixelRectToScreenRect(box.rect, layout);
    if (
      point.x >= sr.x - hitSlopDp &&
      point.x <= sr.x + sr.width + hitSlopDp &&
      point.y >= sr.y - hitSlopDp &&
      point.y <= sr.y + sr.height + hitSlopDp
    ) {
      return box;
    }
  }
  return null;
}
