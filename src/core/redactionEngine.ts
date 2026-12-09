/**
 * Karartma motoru (Kırmızı çizgi 3: gerçek piksel ezme).
 *
 * Akış: kaynak JPEG/PNG çözülür → ekran dışı Skia yüzeyine çizilir → filigran
 * eklenir → karartma kutuları opak siyah ve BlendMode.Src ile alttaki
 * pikselleri DEĞİŞTİREREK boyanır → yüzeyin anlık görüntüsü sıfırdan JPEG
 * (kalite 88) kodlanır → çıktı EXIF denetiminden geçmeden dışarı verilmez.
 *
 * Kutular en son çizilir; filigran dahil hiçbir şey kutunun üstüne binmez.
 * Hatalı bir kutu sessizce atlanmaz, tüm işlem durdurulur (kapalı başarısızlık).
 */
import { BlendMode, FilterMode, ImageFormat, MipmapMode, PaintStyle, Skia, StrokeJoin } from '@shopify/react-native-skia';
import type { SkCanvas, SkFont, SkImage, SkSurface } from '@shopify/react-native-skia';
import { File } from 'expo-file-system';

import type { ExportedImage, PixelRect, RedactionDocument } from '../types/document';
import { createOutputFile } from './cacheManager';
import { isExifFree } from './jpegMetadata';
import { PREVIEW_MAX_EDGE, computePreviewSize } from './previewScale';
import {
  WATERMARK_FILL_ARGB,
  WATERMARK_STROKE_ARGB,
  buildWatermarkText,
  computeWatermarkLayout,
  watermarkFontSize,
} from './watermarkLayout';

/**
 * Opak siyah, ARGB sayı olarak. DİKKAT: Aynı değer METİN olarak ('#FF000000')
 * verilirse Skia onu CSS gibi #RRGGBBAA okur: alfa 0, yani tamamen SAYDAM.
 */
export const REDACTION_COLOR_ARGB = 0xff000000;
export const JPEG_QUALITY = 88;
/** Saydam PNG'ler bu zemine oturur (JPEG'de alfa kanalı yok). */
const BACKGROUND_COLOR_ARGB = 0xffffffff;

export class RedactionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RedactionError';
  }
}

export interface WatermarkInput {
  text: string;
  /** Boyutu motor ayarlar (`setSize`); çağıran yalnızca yazı tipini seçer. */
  font: SkFont;
}

export function decodeImage(bytes: Uint8Array): SkImage {
  const data = Skia.Data.fromBytes(bytes);
  try {
    const image = Skia.Image.MakeImageFromEncoded(data);
    if (!image) throw new RedactionError('Görüntü çözülemedi');
    return image;
  } finally {
    data?.dispose?.();
  }
}

function assertValidBox(box: PixelRect, width: number, height: number): void {
  const { x, y, width: w, height: h } = box;
  const integers = [x, y, w, h].every((v) => Number.isInteger(v));
  const inside = x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height;
  if (!integers || !inside) {
    throw new RedactionError(`Geçersiz karartma kutusu: ${JSON.stringify(box)} (${width}x${height})`);
  }
}

function makeSurface(width: number, height: number): SkSurface {
  // MakeOffscreen GPU bağlamı yoksa null dönebilir; o zaman CPU raster yüzeyi
  // kullanılır. İkisi de ekran dışıdır ve pikseller aynı şekilde ezilir.
  const surface = Skia.Surface.MakeOffscreen(width, height) ?? Skia.Surface.Make(width, height);
  if (!surface) throw new RedactionError('Ekran dışı yüzey oluşturulamadı');
  return surface;
}

function drawWatermark(canvas: SkCanvas, input: WatermarkInput, width: number, height: number): void {
  const image = { width, height };
  const fontSize = watermarkFontSize(image);
  input.font.setSize(fontSize);
  const textWidth = input.font.getTextWidth(input.text);
  if (!(textWidth > 0)) {
    throw new RedactionError('Filigran yazı tipi metni çizemiyor');
  }
  const layout = computeWatermarkLayout(image, input.text, fontSize, textWidth);

  const strokePaint = Skia.Paint();
  const fillPaint = Skia.Paint();
  try {
    strokePaint.setStyle(PaintStyle.Stroke);
    strokePaint.setColor(Skia.Color(WATERMARK_STROKE_ARGB));
    strokePaint.setStrokeWidth(Math.max(1.5, Math.round(fontSize * 0.085)));
    strokePaint.setStrokeJoin(StrokeJoin.Round);
    strokePaint.setAntiAlias(true);

    fillPaint.setStyle(PaintStyle.Fill);
    fillPaint.setColor(Skia.Color(WATERMARK_FILL_ARGB));
    fillPaint.setAntiAlias(true);

    canvas.save();
    canvas.translate(layout.centerX, layout.centerY);
    canvas.rotate(layout.angleDeg, 0, 0);
    for (const origin of layout.origins) {
      canvas.drawText(input.text, origin.x, origin.y, strokePaint, input.font);
      canvas.drawText(input.text, origin.x, origin.y, fillPaint, input.font);
    }
    canvas.restore();
  } finally {
    strokePaint?.dispose?.();
    fillPaint?.dispose?.();
  }
}

/** Kaynağı kutular ezilmiş ve (varsa) filigranlı yeni bir görüntü olarak çizer. */
export function renderRedacted(
  source: SkImage,
  boxes: readonly PixelRect[],
  watermark: WatermarkInput | null = null
): SkImage {
  const width = source.width();
  const height = source.height();
  for (const box of boxes) assertValidBox(box, width, height);

  const surface = makeSurface(width, height);
  const boxPaint = Skia.Paint();
  let snapshot: SkImage | null = null;
  let nonTexture: SkImage | null = null;
  try {
    const canvas = surface.getCanvas();
    canvas.clear(Skia.Color(BACKGROUND_COLOR_ARGB));
    canvas.drawImage(source, 0, 0);

    if (watermark) drawWatermark(canvas, watermark, width, height);

    boxPaint.setColor(Skia.Color(REDACTION_COLOR_ARGB));
    boxPaint.setBlendMode(BlendMode.Src);
    boxPaint.setAntiAlias(false);
    boxPaint.setStyle(PaintStyle.Fill);
    for (const box of boxes) {
      canvas.drawRect(Skia.XYWHRect(box.x, box.y, box.width, box.height), boxPaint);
    }

    surface.flush();
    snapshot = surface.makeImageSnapshot();
    // GPU dokusuna bağlı görüntüyü belleğe kopyala; kodlama GL bağlamına bağlı kalmasın.
    nonTexture = snapshot.makeNonTextureImage();
    return nonTexture ?? snapshot;
  } finally {
    if (snapshot && nonTexture && nonTexture !== snapshot) {
      snapshot?.dispose?.();
    }
    boxPaint?.dispose?.();
    surface?.dispose?.();
  }
}

/**
 * Yalnız ÖNİZLEME için: kaynağı uzun kenarı `maxEdge`'i aşmayacak şekilde
 * küçültür (çıktıya hiç girmez). Kaynak zaten küçük/eşitse kopya yapmaz ve
 * kaynağın kendisini döndürür; çağıran `result === source` ise ikinci kez
 * dispose etmemelidir.
 */
export function downscaleForPreview(source: SkImage, maxEdge: number = PREVIEW_MAX_EDGE): SkImage {
  const size = computePreviewSize({ width: source.width(), height: source.height() }, maxEdge);
  if (size.width === source.width() && size.height === source.height()) return source;

  const surface = makeSurface(size.width, size.height);
  const paint = Skia.Paint();
  let snapshot: SkImage | null = null;
  let nonTexture: SkImage | null = null;
  try {
    const canvas = surface.getCanvas();
    canvas.clear(Skia.Color(BACKGROUND_COLOR_ARGB));
    paint.setAntiAlias(true);
    canvas.drawImageRectOptions(
      source,
      Skia.XYWHRect(0, 0, source.width(), source.height()),
      Skia.XYWHRect(0, 0, size.width, size.height),
      FilterMode.Linear,
      MipmapMode.None,
      paint
    );
    surface.flush();
    snapshot = surface.makeImageSnapshot();
    nonTexture = snapshot.makeNonTextureImage();
    return nonTexture ?? snapshot;
  } finally {
    if (snapshot && nonTexture && nonTexture !== snapshot) {
      snapshot?.dispose?.();
    }
    paint?.dispose?.();
    surface?.dispose?.();
  }
}

/** Görüntüyü sıfırdan JPEG (kalite 88) kodlar ve EXIF denetiminden geçirir. */
export function encodeJpeg(image: SkImage): Uint8Array {
  const bytes = image.encodeToBytes(ImageFormat.JPEG, JPEG_QUALITY);
  if (!bytes || bytes.length === 0) throw new RedactionError('JPEG kodlanamadı');
  if (!isExifFree(bytes)) {
    throw new RedactionError('Çıktı JPEG denetimi geçmedi (EXIF/XMP var ya da dosya bozuk)');
  }
  return bytes;
}

export function redactToJpeg(
  sourceBytes: Uint8Array,
  boxes: readonly PixelRect[],
  watermark: WatermarkInput | null = null
): Uint8Array {
  const source = decodeImage(sourceBytes);
  let redacted: SkImage | null = null;
  try {
    redacted = renderRedacted(source, boxes, watermark);
    return encodeJpeg(redacted);
  } finally {
    redacted?.dispose?.();
    source?.dispose?.();
  }
}

/**
 * Belgeyi okur, karartır, filigranlar ve çıktıyı önbellekteki çalışma
 * klasörüne yazar. Filigran istenmiş ama yazı tipi yoksa ya da kaynak
 * boyutu kayıtlı boyuttan farklıysa (kutular kayar) hiçbir şey yazmaz.
 */
export async function exportRedactedDocument(
  doc: RedactionDocument,
  watermarkFont: SkFont | null,
  now: Date = new Date()
): Promise<ExportedImage> {
  const text = buildWatermarkText(doc.watermark, now);
  if (text && !watermarkFont) throw new RedactionError('Filigran için yazı tipi yüklenemedi');

  const source = decodeImage(await new File(doc.source.uri).bytes());
  let redacted: SkImage | null = null;
  try {
    const { width, height } = doc.source.size;
    if (source.width() !== width || source.height() !== height) {
      throw new RedactionError(
        `Kaynak boyutu ${source.width()}x${source.height()}, beklenen ${width}x${height}`
      );
    }

    const watermark = text && watermarkFont ? { text, font: watermarkFont } : null;
    redacted = renderRedacted(source, doc.boxes.map((box) => box.rect), watermark);
    const jpeg = encodeJpeg(redacted);

    const output = createOutputFile(now);
    await output.write(jpeg);
    return { uri: output.uri, size: { width, height }, createdAt: now.getTime() };
  } finally {
    redacted?.dispose?.();
    source?.dispose?.();
  }
}
