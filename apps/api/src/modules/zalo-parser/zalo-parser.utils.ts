import type { LatLng } from '@sme/shared-contracts';

export interface ExtractedPhone {
  normalized: string;
  matchedRaw: string;
}

const VN_PHONE_REGEX = /(?<!\d)(?:\+?84|0)[\s.-]*(?:[35789](?:[\s.-]*\d){8}|2\d(?:[\s.-]*\d){8})(?!\d)/;
const URL_REGEX = /https?:\/\/[^\s<>"]+/i;
const TRAILING_URL_PUNCTUATION = /[.,;:!?)\]}]+$/;

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function parseLatLngPair(rawPair: string): LatLng | null {
  const cleaned = rawPair.trim().replace(/^loc:/i, '');
  const match = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(cleaned);
  if (!match) return null;

  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!isValidLatLng(lat, lng)) return null;

  return { lat, lng };
}

/**
 * Extracts and normalizes a Vietnamese phone number (`0xxxxxxxxx`) from raw Zalo message text.
 */
export function extractVietnamesePhone(rawText: string): ExtractedPhone | null {
  const match = VN_PHONE_REGEX.exec(rawText);
  if (!match) return null;

  const matchedRaw = match[0];
  let digits = matchedRaw.replace(/\D/g, '');
  if (digits.startsWith('84')) {
    digits = `0${digits.slice(2)}`;
  }

  if (digits.length < 10 || digits.length > 11) {
    return null;
  }

  return {
    normalized: digits,
    matchedRaw,
  };
}

export function extractFirstUrl(rawText: string): string | null {
  const match = URL_REGEX.exec(rawText);
  if (!match) return null;
  return match[0].replace(TRAILING_URL_PUNCTUATION, '');
}

/**
 * Extracts `{ lat, lng }` from a Google Maps URL in strict priority order:
 * 1. `!3d<lat>!4d<lng>` (exact place pin in Google Maps data payload)
 * 2. Query params (`q=`, `query=`, `ll=`, `destination=`, `center=`) or `/maps/search/<lat>,<lng>`
 * 3. `@<lat>,<lng>` (viewport camera center fallback)
 */
export function extractCoordinatesFromUrl(rawUrl: string): LatLng | null {
  let decodedUrl = rawUrl;
  try {
    decodedUrl = decodeURIComponent(rawUrl);
  } catch {
    decodedUrl = rawUrl;
  }

  // Priority 1: !3d<lat>!4d<lng> (use last occurrence when multiple pins appear)
  const pinMatches = Array.from(
    decodedUrl.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g),
  );
  if (pinMatches.length > 0) {
    const lastPin = pinMatches[pinMatches.length - 1]!;
    const lat = Number(lastPin[1]);
    const lng = Number(lastPin[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng };
    }
  }

  // Priority 2: q=/query=/ll=/destination=/center= query parameters or /search/<lat>,<lng>
  try {
    const parsed = new URL(rawUrl);
    for (const key of ['q', 'query', 'll', 'destination', 'center']) {
      const value = parsed.searchParams.get(key);
      if (value) {
        const direct = parseLatLngPair(value);
        if (direct) return direct;

        // Also handle embedded lat,lng inside q param (e.g. q=12.2388,109.1967(Label))
        const embedded = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/.exec(value);
        if (embedded) {
          const lat = Number(embedded[1]);
          const lng = Number(embedded[2]);
          if (isValidLatLng(lat, lng)) {
            return { lat, lng };
          }
        }
      }
    }

    const pathMatch = /\/maps\/(?:search|place)\/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(
      decodeURIComponent(parsed.pathname),
    );
    if (pathMatch) {
      const lat = Number(pathMatch[1]);
      const lng = Number(pathMatch[2]);
      if (isValidLatLng(lat, lng)) {
        return { lat, lng };
      }
    }
  } catch {
    // Fall through to regex extraction if URL parsing fails
  }

  // Priority 3: @<lat>,<lng>
  const viewportMatch = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(decodedUrl);
  if (viewportMatch) {
    const lat = Number(viewportMatch[1]);
    const lng = Number(viewportMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat, lng };
    }
  }

  return null;
}

export function cleanZaloNote(
  rawText: string,
  matchedPhoneRaw?: string | null,
  matchedUrl?: string | null,
): string {
  let note = rawText;
  if (matchedUrl) {
    note = note.replace(matchedUrl, ' ');
  }
  if (matchedPhoneRaw) {
    note = note.replace(matchedPhoneRaw, ' ');
  }
  return note.replace(/\s+/g, ' ').trim();
}
