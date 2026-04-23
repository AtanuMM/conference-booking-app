/**
 * Slot math helpers.
 *
 * The venue opens 09:00 and closes 21:00 local to VENUE_TZ.
 * We store slot boundaries as UTC Date objects; the helpers here translate
 * between a calendar date in venue-local time and the 12 UTC slot start
 * timestamps for that day.
 */

import { env } from '../config/env.js';

export const SLOT_DURATION_MS = 60 * 60 * 1000;
export const OPEN_HOUR = 9;
export const CLOSE_HOUR = 21;
export const SLOTS_PER_DAY = CLOSE_HOUR - OPEN_HOUR; // 12

/**
 * Given a calendar date string "YYYY-MM-DD" interpreted in the venue TZ,
 * return the 12 UTC Date objects marking each slot's start time.
 */
export function buildSlotStartsForDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error(`Invalid date: ${dateStr}. Expected YYYY-MM-DD.`);
  }
  const [year, month, day] = dateStr.split('-').map(Number);

  const starts = [];
  for (let h = OPEN_HOUR; h < CLOSE_HOUR; h += 1) {
    starts.push(localWallClockToUtc(year, month, day, h, 0));
  }
  return starts;
}

/**
 * Convert a wall-clock (year, month, day, hour, minute) in VENUE_TZ into a UTC Date.
 * Uses Intl.DateTimeFormat to discover the timezone offset for the target
 * instant (handling DST correctly).
 */
export function localWallClockToUtc(year, month, day, hour, minute) {
  // First, build a UTC guess for the wall-clock instant.
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  // Work out what that instant looks like in the venue TZ.
  const offsetMs = getTimeZoneOffsetMs(env.VENUE_TZ, utcGuess);
  // Subtract that offset to get the true UTC instant that corresponds to the
  // chosen venue wall-clock.
  return new Date(utcGuess - offsetMs);
}

/**
 * Compute the offset (venueTZ minus UTC) in milliseconds at the given instant.
 * E.g. Asia/Kolkata at any instant returns +19800000 (5h30m).
 */
export function getTimeZoneOffsetMs(timeZone, atInstantMs) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = dtf.formatToParts(new Date(atInstantMs));
  const map = {};
  for (const p of parts) if (p.type !== 'literal') map[p.type] = p.value;
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    Number(map.hour),
    Number(map.minute),
    Number(map.second),
  );
  return asUtc - atInstantMs;
}

export function isAlignedSlotStart(date, validStarts) {
  const t = date.getTime();
  return validStarts.some((s) => s.getTime() === t);
}

export function addHour(date) {
  return new Date(date.getTime() + SLOT_DURATION_MS);
}
