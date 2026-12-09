import { requireNativeModule } from 'expo-modules-core';

export interface PdfInfo {
  pageCount: number;
}

export interface RenderedPdfPage {
  uri: string;
  width: number;
  height: number;
}

interface PdfToolsNativeModule {
  pickPdfAsync(): Promise<string | null>;
  getPdfInfoAsync(fileUri: string): Promise<PdfInfo>;
  renderPdfPageAsync(fileUri: string, pageIndex: number, maxSide: number): Promise<RenderedPdfPage>;
}

const PdfTools = requireNativeModule<PdfToolsNativeModule>('PdfTools');

export function pickPdfAsync(): Promise<string | null> {
  return PdfTools.pickPdfAsync();
}

export function getPdfInfoAsync(fileUri: string): Promise<PdfInfo> {
  return PdfTools.getPdfInfoAsync(fileUri);
}

export function renderPdfPageAsync(
  fileUri: string,
  pageIndex: number,
  maxSide: number
): Promise<RenderedPdfPage> {
  return PdfTools.renderPdfPageAsync(fileUri, pageIndex, maxSide);
}
