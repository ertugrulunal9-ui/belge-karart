/**
 * Bağlam filigranının metni ve yerleşimi (saf hesap, Skia'ya bağımlı değil).
 *
 * Filigran tüm görüntüye çapraz ve tekrarlı döşenir; böylece belgenin bir
 * parçası kırpılıp başka amaçla kullanılsa da metin üzerinde kalır.
 *
 * Çizim (redactionEngine): tuval görüntü merkezine taşınır, `angleDeg` kadar
 * döndürülür ve metin her `origins` noktasına (taban çizgisinin sol başı)
 * yazılır. Döndürülmüş çerçevede görüntünün köşegeni kadar bir kare
 * döşendiği için açı ne olursa olsun görüntünün her yeri kaplanır.
 */
import type { PixelSize, Watermark, WatermarkPreset } from '../types/document';

export const WATERMARK_PRESET_LABELS: Readonly<Record<WatermarkPreset, string>> = {
  'real-estate': 'Kira / Emlak',
  'car-rental': 'Araç Kiralama',
  'payment-proof': 'Ödeme Kanıtı',
  verification: 'Doğrulama',
};

export const CUSTOM_TEXT_MAX_LENGTH = 40;
export const WATERMARK_ANGLE_DEG = -30;
/** ARGB: %32 karbon siyah dolgu; açık belgelerde net, metni boğmayan mühür baskısı. */
export const WATERMARK_FILL_ARGB = 0x52141517;
/** ARGB: %42 beyaz ters kontur; koyu mod dekont ve gri hologramda okunurluk sağlar. */
export const WATERMARK_STROKE_ARGB = 0x6bffffff;
/** Geriye dönük uyumluluk için ana filigran dolgu rengi. */
export const WATERMARK_COLOR_ARGB = WATERMARK_FILL_ARGB;

export interface WatermarkOrigin {
  x: number;
  y: number;
}

export interface WatermarkLayout {
  text: string;
  fontSize: number;
  angleDeg: number;
  /** Döndürme merkezi: görüntü merkezi (ham piksel). */
  centerX: number;
  centerY: number;
  /** Döndürülmüş çerçevede, merkeze göre metin taban çizgisi başlangıçları. */
  origins: WatermarkOrigin[];
  rowStep: number;
  colStep: number;
}

/** Satır sonu ve kontrol karakterlerini atar, boşlukları sadeleştirir, uzunluğu sınırlar. */
export function sanitizeCustomText(raw: string): string {
  // Satır ayırıcıları (U+2028/U+2029) bir sonraki \s+ adımı boşluğa çevirir.
  const flattened = raw.replace(/[\x00-\x1f\x7f-\x9f]/g, ' ');
  const collapsed = flattened.replace(/\s+/g, ' ').trim();
  // Array.from: emoji gibi iki parçalı karakterler ortadan bölünmesin.
  return Array.from(collapsed).slice(0, CUSTOM_TEXT_MAX_LENGTH).join('').trim();
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Örnek: 02.12.2026 (yerel saat; Intl'e bağımlı değil). */
export function formatWatermarkDate(date: Date): string {
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

/** Filigran metni; filigran yoksa ya da özel metin boşsa `null`. */
export function buildWatermarkText(watermark: Watermark, date: Date): string | null {
  const stamp = formatWatermarkDate(date);
  switch (watermark.kind) {
    case 'none':
      return null;
    case 'preset':
      return `${WATERMARK_PRESET_LABELS[watermark.preset]} için · ${stamp}`;
    case 'custom': {
      const text = sanitizeCustomText(watermark.text);
      return text ? `${text} · ${stamp}` : null;
    }
  }
}

/** Yazı boyutu (ham piksel): kısa kenarın %4'ü, 12–144 aralığında. */
export function watermarkFontSize(image: PixelSize): number {
  const size = Math.min(image.width, image.height) * 0.04;
  return Math.round(Math.min(Math.max(size, 12), 144));
}

function assertPositive(value: number, label: string): void {
  if (!(Number.isFinite(value) && value > 0)) {
    throw new RangeError(`${label} geçersiz: ${value}`);
  }
}

/**
 * Döşeme yerleşimini hesaplar. `textWidth`, metnin `fontSize` boyutundaki
 * genişliğidir (çizimi yapan taraf yazı tipiyle ölçer).
 */
export function computeWatermarkLayout(
  image: PixelSize,
  text: string,
  fontSize: number,
  textWidth: number
): WatermarkLayout {
  assertPositive(image.width, 'Görüntü genişliği');
  assertPositive(image.height, 'Görüntü yüksekliği');
  assertPositive(fontSize, 'Yazı boyutu');
  assertPositive(textWidth, 'Metin genişliği');

  const half = Math.hypot(image.width, image.height) / 2;
  const rowStep = fontSize * 4.4;
  const colStep = textWidth + fontSize * 3.4;
  const rowCount = Math.ceil(half / rowStep) + 1;
  const colCount = Math.ceil(half / colStep) + 1;

  const origins: WatermarkOrigin[] = [];
  for (let row = -rowCount; row <= rowCount; row += 1) {
    // Tuğla düzeni: tek satırlar yarım adım kayar.
    const shift = Math.abs(row) % 2 === 1 ? colStep / 2 : 0;
    // Metin ortası ızgara noktasına gelsin; taban çizgisi satırın yarım yazı altında.
    const y = row * rowStep + fontSize / 2;
    for (let col = -colCount; col <= colCount; col += 1) {
      origins.push({ x: col * colStep + shift - textWidth / 2, y });
    }
  }

  return {
    text,
    fontSize,
    angleDeg: WATERMARK_ANGLE_DEG,
    centerX: image.width / 2,
    centerY: image.height / 2,
    origins,
    rowStep,
    colStep,
  };
}
