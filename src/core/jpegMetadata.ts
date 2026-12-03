/**
 * Paylaşılacak JPEG'de EXIF kalmadığını doğrular.
 *
 * Kural: Çıktıda APP1 segmenti (0xFF 0xE1) olmamalı. APP1 hem EXIF'i (konum,
 * cihaz, tarih) hem XMP'yi taşır; ikisi de istenmez.
 *
 * Ham bayt araması yerine segment yapısı okunur: 0xFF 0xE1 dizisi başka bir
 * segmentin verisinde (yorum, tablo vb.) rastlantıyla geçebilir ve bu bir APP1
 * değildir. Tersine, progressive JPEG'de taramalar arasına yerleşmiş bir APP1
 * de yakalanır.
 *
 * Güvenli taraf: Okunamayan, yarım kalan ya da EOI'den sonra veri taşıyan bir
 * dosya (ör. sonuna ikinci bir görüntü eklenmiş) temiz SAYILMAZ.
 */

export const JPEG_MARKER = {
  SOI: 0xd8,
  EOI: 0xd9,
  SOS: 0xda,
  APP1: 0xe1,
} as const;

export class JpegParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'JpegParseError';
  }
}

export interface JpegStructure {
  /** Sırasıyla görülen işaretçiler (0xFF'den sonraki bayt). RSTn tarama verisi içinde sayılmaz. */
  markers: number[];
  /** EOI'den sonra kalan bayt sayısı. */
  trailingBytes: number;
}

/** Uzunluk alanı olmayan işaretçiler: TEM ve RST0–RST7. */
function isStandalone(marker: number): boolean {
  return marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7);
}

/** Tarama (SOS) sonrası sıkıştırılmış veriyi atlar; bir sonraki işaretçinin konumunu döndürür. */
function skipEntropyCodedData(bytes: Uint8Array, start: number): number {
  let i = start;
  while (i < bytes.length - 1) {
    if (bytes[i] !== 0xff) {
      i += 1;
      continue;
    }
    const next = bytes[i + 1];
    if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
      // 0xFF 0x00: veri içindeki 0xFF baytının dolgusu; RSTn: yeniden başlatma işaretçisi.
      i += 2;
    } else if (next === 0xff) {
      // İşaretçiden önceki dolgu baytı.
      i += 1;
    } else {
      return i;
    }
  }
  throw new JpegParseError('Tarama verisi bir işaretçiye ulaşmadan bitti');
}

/** JPEG'in işaretçi dizisini okur. Geçersiz ya da yarım dosyada `JpegParseError` fırlatır. */
export function readJpegStructure(bytes: Uint8Array): JpegStructure {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== JPEG_MARKER.SOI) {
    throw new JpegParseError('JPEG başlangıcı (SOI) yok');
  }

  const markers: number[] = [JPEG_MARKER.SOI];
  let i = 2;

  while (i < bytes.length) {
    if (bytes[i] !== 0xff) {
      throw new JpegParseError(`${i}. baytta işaretçi bekleniyordu`);
    }
    while (i < bytes.length && bytes[i] === 0xff) i += 1;
    if (i >= bytes.length) break;

    const marker = bytes[i];
    i += 1;
    if (marker === 0x00 || marker === JPEG_MARKER.SOI) {
      throw new JpegParseError(`Geçersiz işaretçi 0x${marker.toString(16)} (${i - 1}. bayt)`);
    }
    markers.push(marker);

    if (marker === JPEG_MARKER.EOI) {
      return { markers, trailingBytes: bytes.length - i };
    }
    if (isStandalone(marker)) continue;

    if (i + 2 > bytes.length) throw new JpegParseError('Segment uzunluğu eksik');
    const length = (bytes[i] << 8) | bytes[i + 1];
    if (length < 2) throw new JpegParseError(`Geçersiz segment uzunluğu ${length}`);
    const end = i + length;
    if (end > bytes.length) throw new JpegParseError('Segment dosya sonunu aşıyor');
    i = end;

    if (marker === JPEG_MARKER.SOS) {
      i = skipEntropyCodedData(bytes, i);
    }
  }

  throw new JpegParseError('JPEG bitişi (EOI) yok');
}

/**
 * Paylaşım öncesi kontrol: geçerli bir JPEG ise, APP1 içermiyorsa ve EOI'den
 * sonra veri yoksa `true`. Diğer her durumda `false` (hata fırlatmaz).
 */
export function isExifFree(bytes: Uint8Array): boolean {
  try {
    const { markers, trailingBytes } = readJpegStructure(bytes);
    return trailingBytes === 0 && !markers.includes(JPEG_MARKER.APP1);
  } catch (error) {
    if (error instanceof JpegParseError) return false;
    throw error;
  }
}
