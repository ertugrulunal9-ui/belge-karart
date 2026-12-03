/// <reference types="node" />
import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { join } from 'path';

import { JPEG_MARKER, JpegParseError, isExifFree, readJpegStructure } from '../jpegMetadata';

// Gerçek JPEG örnekleri Pillow ile üretildi (24x16 gürültü, kalite 88):
// baseline, progressive, restart-markers temiz; with-exif içinde Make/Model EXIF'i var.
const fixture = (name: string): Uint8Array => new Uint8Array(readFileSync(join(__dirname, 'fixtures', name)));

const SOI = [0xff, 0xd8];
const EOI = [0xff, 0xd9];
const ascii = (text: string): number[] => [...text].map((c) => c.charCodeAt(0));
const segment = (marker: number, payload: number[]): number[] => {
  const length = payload.length + 2;
  return [0xff, marker, length >> 8, length & 0xff, ...payload];
};
const jpeg = (...parts: number[][]): Uint8Array => Uint8Array.from(parts.flat());

const APP0_JFIF = segment(0xe0, [...ascii('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
const APP1_EXIF = segment(JPEG_MARKER.APP1, [...ascii('Exif'), 0, 0, 0x4d, 0x4d, 0, 0x2a]);
const APP1_XMP = segment(JPEG_MARKER.APP1, [...ascii('http://ns.adobe.com/xap/1.0/'), 0, ...ascii('<x/>')]);
const DQT = segment(0xdb, [0, ...new Array(64).fill(1)]);
const SOS = segment(JPEG_MARKER.SOS, [1, 1, 0x00, 0, 63, 0]);
// Tarama verisi: 0xFF 0x00 dolgusu ve RST0 içerir; ikisi de işaretçi sayılmamalı.
const SCAN_DATA = [0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56];

describe('gerçek JPEG örnekleri', () => {
  it.each(['baseline.jpg', 'progressive.jpg', 'restart-markers.jpg'])('%s temiz sayılır', (name) => {
    const bytes = fixture(name);
    expect(isExifFree(bytes)).toBe(true);
    const { markers, trailingBytes } = readJpegStructure(bytes);
    expect(markers[0]).toBe(JPEG_MARKER.SOI);
    expect(markers[markers.length - 1]).toBe(JPEG_MARKER.EOI);
    expect(markers).toContain(JPEG_MARKER.SOS);
    expect(trailingBytes).toBe(0);
  });

  it('progressive örnekte birden çok tarama okunur', () => {
    const { markers } = readJpegStructure(fixture('progressive.jpg'));
    expect(markers.filter((m) => m === JPEG_MARKER.SOS).length).toBeGreaterThan(1);
  });

  it('EXIF içeren örnek reddedilir', () => {
    const bytes = fixture('with-exif.jpg');
    expect(readJpegStructure(bytes).markers).toContain(JPEG_MARKER.APP1);
    expect(isExifFree(bytes)).toBe(false);
  });

  it('temiz örneğe sonradan eklenen EXIF yakalanır', () => {
    const clean = Array.from(fixture('baseline.jpg'));
    expect(isExifFree(Uint8Array.from([...SOI, ...APP1_EXIF, ...clean.slice(2)]))).toBe(false);
  });
});

describe('sentetik yapılar', () => {
  it('APP1 olmayan geçerli dosya temizdir', () => {
    expect(isExifFree(jpeg(SOI, APP0_JFIF, DQT, SOS, SCAN_DATA, EOI))).toBe(true);
  });

  it('EXIF ve XMP taşıyan APP1 reddedilir', () => {
    expect(isExifFree(jpeg(SOI, APP1_EXIF, DQT, SOS, SCAN_DATA, EOI))).toBe(false);
    expect(isExifFree(jpeg(SOI, APP1_XMP, DQT, SOS, SCAN_DATA, EOI))).toBe(false);
  });

  it('başka segmentin verisindeki 0xFF 0xE1 dizisini APP1 saymaz', () => {
    const comment = segment(0xfe, [0x41, 0xff, 0xe1, 0x00, 0x10, 0x42]);
    const bytes = jpeg(SOI, APP0_JFIF, comment, DQT, SOS, SCAN_DATA, EOI);
    expect(Array.from(bytes).some((b, i) => b === 0xff && bytes[i + 1] === 0xe1)).toBe(true);
    expect(isExifFree(bytes)).toBe(true);
  });

  it('taramalar arasına yerleşmiş APP1 yakalanır', () => {
    expect(isExifFree(jpeg(SOI, DQT, SOS, SCAN_DATA, APP1_EXIF, SOS, SCAN_DATA, EOI))).toBe(false);
  });

  it('işaretçi öncesi dolgu baytlarını (0xFF 0xFF) tolere eder', () => {
    const bytes = jpeg(SOI, [0xff, 0xff], APP0_JFIF, SOS, SCAN_DATA, [0xff, 0xff], EOI);
    expect(readJpegStructure(bytes).markers).toEqual([0xd8, 0xe0, 0xda, 0xd9]);
    expect(isExifFree(bytes)).toBe(true);
  });

  it('EOI sonrasında veri varsa temiz saymaz', () => {
    const bytes = jpeg(SOI, APP0_JFIF, SOS, SCAN_DATA, EOI, SOI, APP1_EXIF, EOI);
    expect(readJpegStructure(bytes).trailingBytes).toBe(2 + APP1_EXIF.length + 2);
    expect(isExifFree(bytes)).toBe(false);
  });
});

describe('geçersiz girdiler', () => {
  it.each([
    ['boş', jpeg([])],
    ['SOI yok', jpeg(APP0_JFIF, EOI)],
    ['PNG imzası', jpeg([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    ['EOI yok', jpeg(SOI, APP0_JFIF, DQT)],
    ['tarama verisi yarım', jpeg(SOI, SOS, SCAN_DATA)],
    ['segment dosya sonunu aşıyor', jpeg(SOI, [0xff, 0xe0, 0x00, 0x40, 0x01])],
    ['uzunluk alanı eksik', jpeg(SOI, [0xff, 0xe0, 0x00])],
    ['uzunluk 2den küçük', jpeg(SOI, [0xff, 0xe0, 0x00, 0x01], EOI)],
    ['segmentler arasında çöp bayt', jpeg(SOI, [0x00], APP0_JFIF, EOI)],
  ])('%s: okuyucu hata verir, kontrol false döner', (_label, bytes) => {
    expect(() => readJpegStructure(bytes)).toThrow(JpegParseError);
    expect(isExifFree(bytes)).toBe(false);
  });
});
