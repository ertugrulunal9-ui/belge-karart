/**
 * PDF belge yükleyici (Android yerleşik PdfRenderer + SAF seçici).
 *
 * - Dış kütüphane veya ağ izni gerektirmez.
 * - Seçilen PDF sayfası yüksek çözünürlüklü JPEG olarak önbelleğe dökülür,
 *   ardından kaynak PDF ve küçük önizlemeler hemen temizlenir (`purgeTemporaryFiles`).
 * - Çıktı düzleştirilmiş JPEG olduğu için karartılan alanların altında gizli
 *   kopyalanabilir PDF metin katmanı kalmaz.
 */
import {
  getPdfInfoAsync,
  pickPdfAsync,
  renderPdfPageAsync,
} from '../../modules/pdf-tools';
import type { DocumentSource, SourceDocument } from '../types/document';
import { purgeTemporaryFiles } from './cacheManager';
import { toFileUri } from './documentLoader';

/** Tam düzenleme için PDF sayfasının uzun kenar çözünürlüğü (piksel). */
export const PDF_RENDER_MAX_SIDE = 3000;
/** Çok sayfalı PDF sayfa seçici kartları için küçük önizleme uzun kenarı. */
export const PDF_THUMB_MAX_SIDE = 420;

export interface PdfDocumentInfo {
  uri: string;
  pageCount: number;
}

export interface RenderedPdfThumbnail {
  uri: string;
  width: number;
  height: number;
}

function stripQueryAndHash(value: string): string {
  return value.split(/[?#]/, 1)[0];
}

/** Paylaşılan girdinin MIME tipi veya dosya adına göre PDF olup olmadığını belirler. */
export function isPdfInput(
  mimeType?: string | null,
  fileName?: string | null,
  path?: string | null
): boolean {
  const mime = mimeType?.trim().toLowerCase();
  if (mime === 'application/pdf' || mime === 'application/x-pdf') return true;
  const candidates = [fileName, path];
  return candidates.some((item) => {
    if (!item) return false;
    return stripQueryAndHash(item.trim().toLowerCase()).endsWith('.pdf');
  });
}

/** Yerel PDF hatasını kullanıcıya anlaşılır Türkçe kategoriye ayırır. */
export function classifyPdfError(err: unknown): 'encrypted' | 'invalid' {
  if (err && typeof err === 'object') {
    const code = (err as { code?: unknown }).code;
    const message = (err as { message?: unknown }).message;
    if (code === 'PDF_ENCRYPTED') return 'encrypted';
    if (typeof message === 'string' && /PDF_ENCRYPTED|SecurityException/i.test(message)) {
      return 'encrypted';
    }
  }
  return 'invalid';
}

export function pickPdfFile(): Promise<string | null> {
  return pickPdfAsync();
}

export async function inspectPdf(input: string): Promise<PdfDocumentInfo> {
  const uri = toFileUri(input);
  const info = await getPdfInfoAsync(uri);
  if (!Number.isInteger(info.pageCount) || info.pageCount < 1) {
    throw new RangeError(`Geçersiz PDF sayfa sayısı: ${info.pageCount}`);
  }
  return { uri, pageCount: info.pageCount };
}

export function renderPdfThumbnail(
  pdfUri: string,
  pageIndex: number
): Promise<RenderedPdfThumbnail> {
  return renderPdfPageAsync(toFileUri(pdfUri), pageIndex, PDF_THUMB_MAX_SIDE);
}

/** Seçilen PDF sayfasını düzenlemeye hazır JPEG olarak açar ve kaynak PDF'i önbellekten siler. */
export async function loadPdfPage(
  pdfUri: string,
  pageIndex: number,
  source: DocumentSource,
  now: number = Date.now()
): Promise<SourceDocument> {
  const rendered = await renderPdfPageAsync(toFileUri(pdfUri), pageIndex, PDF_RENDER_MAX_SIDE);
  purgeTemporaryFiles([rendered.uri]);
  return {
    uri: rendered.uri,
    size: { width: rendered.width, height: rendered.height },
    source,
    loadedAt: now,
  };
}
