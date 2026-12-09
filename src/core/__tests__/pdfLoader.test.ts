import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockPickPdfAsync = jest.fn<() => Promise<string | null>>();
const mockGetPdfInfoAsync = jest.fn<(uri: string) => Promise<{ pageCount: number }>>();
const mockRenderPdfPageAsync =
  jest.fn<(uri: string, pageIndex: number, maxSide: number) => Promise<{ uri: string; width: number; height: number }>>();

const mockPurgeTemporaryFiles = jest.fn<(keepUris?: readonly string[]) => void>();

jest.mock('../../../modules/pdf-tools', () => ({
  pickPdfAsync: () => mockPickPdfAsync(),
  getPdfInfoAsync: (uri: string) => mockGetPdfInfoAsync(uri),
  renderPdfPageAsync: (uri: string, pageIndex: number, maxSide: number) =>
    mockRenderPdfPageAsync(uri, pageIndex, maxSide),
}));

jest.mock('../cacheManager', () => ({
  purgeTemporaryFiles: (keepUris?: readonly string[]) => mockPurgeTemporaryFiles(keepUris),
}));

import {
  PDF_RENDER_MAX_SIDE,
  PDF_THUMB_MAX_SIDE,
  classifyPdfError,
  inspectPdf,
  isPdfInput,
  loadPdfPage,
  pickPdfFile,
  renderPdfThumbnail,
} from '../pdfLoader';

beforeEach(() => {
  jest.clearAllMocks();
});

describe('isPdfInput', () => {
  it('application/pdf MIME tipini tanır', () => {
    expect(isPdfInput('application/pdf', 'dekont', '/cache/x')).toBe(true);
    expect(isPdfInput('APPLICATION/PDF', null, null)).toBe(true);
    expect(isPdfInput('application/x-pdf', null, null)).toBe(true);
  });

  it('octet-stream veya boş MIME tipinde .pdf uzantısını tanır', () => {
    expect(isPdfInput('application/octet-stream', 'Garanti_Dekont.PDF', '/cache/tmp')).toBe(true);
    expect(isPdfInput(null, null, 'file:///cache/belge.pdf?v=1')).toBe(true);
  });

  it('görsel ve diğer dosyalar için false döner', () => {
    expect(isPdfInput('image/jpeg', 'foto.jpg', '/cache/foto.jpg')).toBe(false);
    expect(isPdfInput('text/plain', 'not.txt', '/cache/not.txt')).toBe(false);
    expect(isPdfInput(null, null, null)).toBe(false);
  });
});

describe('classifyPdfError', () => {
  it('PDF_ENCRYPTED kodu veya SecurityException mesajını şifreli olarak sınıflar', () => {
    expect(classifyPdfError({ code: 'PDF_ENCRYPTED', message: 'Şifreli' })).toBe('encrypted');
    expect(classifyPdfError(new Error('java.lang.SecurityException: password required'))).toBe(
      'encrypted'
    );
  });

  it('diğer hataları invalid olarak sınıflar', () => {
    expect(classifyPdfError({ code: 'PDF_INVALID', message: 'bozuk' })).toBe('invalid');
    expect(classifyPdfError(new Error('unknown'))).toBe('invalid');
    expect(classifyPdfError('string error')).toBe('invalid');
  });
});

describe('inspectPdf', () => {
  it('yol şemasızsa file:// ekler ve sayfa sayısını döndürür', async () => {
    mockGetPdfInfoAsync.mockResolvedValueOnce({ pageCount: 3 });
    const result = await inspectPdf('/data/cache/dekont.pdf');
    expect(mockGetPdfInfoAsync).toHaveBeenCalledWith('file:///data/cache/dekont.pdf');
    expect(result).toEqual({ uri: 'file:///data/cache/dekont.pdf', pageCount: 3 });
  });

  it('sıfır veya geçersiz sayfa sayısında hata verir', async () => {
    mockGetPdfInfoAsync.mockResolvedValueOnce({ pageCount: 0 });
    await expect(inspectPdf('file:///data/cache/bos.pdf')).rejects.toThrow(RangeError);
  });
});

describe('pickPdfFile & renderPdfThumbnail', () => {
  it('pickPdfAsync sonucunu döndürür', async () => {
    mockPickPdfAsync.mockResolvedValueOnce('file:///data/cache/secilen.pdf');
    expect(await pickPdfFile()).toBe('file:///data/cache/secilen.pdf');
  });

  it('renderPdfThumbnail küçük kenar sınırını kullanır', async () => {
    mockRenderPdfPageAsync.mockResolvedValueOnce({
      uri: 'file:///data/cache/thumb.jpg',
      width: 297,
      height: 420,
    });
    const thumb = await renderPdfThumbnail('/data/cache/belge.pdf', 1);
    expect(mockRenderPdfPageAsync).toHaveBeenCalledWith(
      'file:///data/cache/belge.pdf',
      1,
      PDF_THUMB_MAX_SIDE
    );
    expect(thumb.height).toBe(420);
  });
});

describe('loadPdfPage', () => {
  it('sayfayı tam çözünürlük sınırıyla döker ve önbellekte yalnızca çıktıyı bırakır', async () => {
    mockRenderPdfPageAsync.mockResolvedValueOnce({
      uri: 'file:///data/cache/pdf-p0.jpg',
      width: 2121,
      height: 3000,
    });

    const doc = await loadPdfPage('/data/cache/dekont.pdf', 0, 'pdf-picker', 1700000000000);

    expect(mockRenderPdfPageAsync).toHaveBeenCalledWith(
      'file:///data/cache/dekont.pdf',
      0,
      PDF_RENDER_MAX_SIDE
    );
    expect(mockPurgeTemporaryFiles).toHaveBeenCalledWith(['file:///data/cache/pdf-p0.jpg']);
    expect(doc).toEqual({
      uri: 'file:///data/cache/pdf-p0.jpg',
      size: { width: 2121, height: 3000 },
      source: 'pdf-picker',
      loadedAt: 1700000000000,
    });
  });
});
