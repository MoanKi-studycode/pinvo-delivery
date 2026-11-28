import { describe, expect, it } from 'vitest';
import {
  cleanZaloNote,
  extractCoordinatesFromUrl,
  extractFirstUrl,
  extractVietnamesePhone,
} from '../src/modules/zalo-parser/zalo-parser.utils.js';

describe('zalo-parser.utils — Phone, URL & Coordinate Extraction', () => {
  it('prioritizes !3d!4d over ?q= and @lat,lng viewport coordinates', () => {
    const url =
      'https://www.google.com/maps/place/Test/@12.1111,109.1111,17z/data=!3m1!4b1!8m2!3d12.2388!4d109.1967?q=12.9999,109.9999';
    expect(extractCoordinatesFromUrl(url)).toEqual({ lat: 12.2388, lng: 109.1967 });
  });

  it('extracts coordinates from ?q= and &ll= when !3d!4d is absent', () => {
    expect(
      extractCoordinatesFromUrl('https://maps.google.com/?q=12.2451,109.1922&z=16'),
    ).toEqual({ lat: 12.2451, lng: 109.1922 });

    expect(
      extractCoordinatesFromUrl('https://www.google.com/maps?ll=12.2505,109.1880'),
    ).toEqual({ lat: 12.2505, lng: 109.188 });

    expect(
      extractCoordinatesFromUrl('https://maps.google.com/maps?q=loc:12.2401,109.1950'),
    ).toEqual({ lat: 12.2401, lng: 109.195 });
  });

  it('falls back to @lat,lng viewport when neither !3d!4d nor q=/ll= exists', () => {
    expect(
      extractCoordinatesFromUrl('https://www.google.com/maps/@12.2612,109.1903,18z'),
    ).toEqual({ lat: 12.2612, lng: 109.1903 });
  });

  it('returns null for URLs without valid coordinates', () => {
    expect(extractCoordinatesFromUrl('https://maps.app.goo.gl/abc123')).toBeNull();
    expect(extractCoordinatesFromUrl('https://maps.google.com/?q=999,999')).toBeNull();
  });

  it('extracts and normalizes Vietnamese phone numbers in multiple formats', () => {
    expect(extractVietnamesePhone('Anh Hùng 0905123456 giao sớm')?.normalized).toBe('0905123456');
    expect(extractVietnamesePhone('SĐT: 0905.123.456 nhé')?.normalized).toBe('0905123456');
    expect(extractVietnamesePhone('Gọi 0905 123 456')?.normalized).toBe('0905123456');
    expect(extractVietnamesePhone('LH +84 905-123-456 gấp')?.normalized).toBe('0905123456');
    expect(extractVietnamesePhone('Không có số điện thoại 12.2388, 109.1967')).toBeNull();
  });

  it('extracts first URL and produces clean order note', () => {
    const raw = 'Anh Hùng 0905123456 2 thùng nước https://maps.app.goo.gl/xyz.';
    const phone = extractVietnamesePhone(raw);
    const url = extractFirstUrl(raw);
    const note = cleanZaloNote(raw, phone?.matchedRaw, url);

    expect(phone?.normalized).toBe('0905123456');
    expect(url).toBe('https://maps.app.goo.gl/xyz');
    expect(note).toBe('Anh Hùng 2 thùng nước .');
  });
});
