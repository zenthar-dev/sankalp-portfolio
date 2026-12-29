/**
 * Sakura Shrine stage table and visitor local-time mapping.
 *
 * Single source of truth for the shared 24-second video loop:
 * - Zero server-side time, IP lookup, or hardcoded timezone offsets.
 * - Uses only the visitor's browser local Date (including DST).
 */

export const VIDEO_SRC = '/media/sakura-shrine-cycle.mp4';
export const POSTER_SRC = '/media/sakura-shrine-poster.png';
export const CYCLE_DURATION_S = 24.0;
export const DEFAULT_STAGE_ID = 'afternoon';

/**
 * Each stage defines its preferred anchor timestamp (seconds) and one or more
 * playback parts inside the shared 24.00 s video file.
 * Morning wraps past the end of the file, so it is stored as two parts.
 */
export const STAGES = Object.freeze({
  morning: Object.freeze({
    id: 'morning',
    label: 'Morning',
    anchor: 0.0,
    parts: Object.freeze([
      Object.freeze({ start: 23.04, end: 24.0 }),
      Object.freeze({ start: 0.0, end: 2.04 }),
    ]),
  }),
  afternoon: Object.freeze({
    id: 'afternoon',
    label: 'Afternoon',
    anchor: 4.08,
    parts: Object.freeze([Object.freeze({ start: 2.04, end: 6.36 })]),
  }),
  'golden-sunset': Object.freeze({
    id: 'golden-sunset',
    label: 'Golden Sunset',
    anchor: 8.64,
    parts: Object.freeze([Object.freeze({ start: 6.36, end: 10.32 })]),
  }),
  'pink-twilight': Object.freeze({
    id: 'pink-twilight',
    label: 'Pink Twilight',
    anchor: 12.0,
    parts: Object.freeze([Object.freeze({ start: 10.32, end: 13.44 })]),
  }),
  'blue-hour': Object.freeze({
    id: 'blue-hour',
    label: 'Blue Hour',
    anchor: 14.88,
    parts: Object.freeze([Object.freeze({ start: 13.44, end: 16.56 })]),
  }),
  night: Object.freeze({
    id: 'night',
    label: 'Night',
    anchor: 18.24,
    parts: Object.freeze([Object.freeze({ start: 16.56, end: 20.16 })]),
  }),
  dawn: Object.freeze({
    id: 'dawn',
    label: 'Dawn',
    anchor: 22.08,
    parts: Object.freeze([Object.freeze({ start: 20.16, end: 23.04 })]),
  }),
});

/**
 * Look up a stage configuration by id, falling back to Afternoon.
 */
export function getStageById(id) {
  return STAGES[id] || STAGES[DEFAULT_STAGE_ID];
}

/**
 * Return the stage matching the visitor's local hours and minutes.
 * Schedule:
 *   05:00-06:59  Dawn
 *   07:00-10:59  Morning
 *   11:00-15:59  Afternoon
 *   16:00-17:59  Golden Sunset
 *   18:00-18:59  Pink Twilight
 *   19:00-19:59  Blue Hour
 *   20:00-04:59  Night
 *
 * Defaults to Afternoon if the clock is unreadable.
 */
export function getStageFromClock(date = new Date()) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
    return STAGES[DEFAULT_STAGE_ID];
  }

  const hours = date.getHours();
  const minutes = date.getMinutes();

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return STAGES[DEFAULT_STAGE_ID];
  }

  const totalMinutes = hours * 60 + minutes;

  if (totalMinutes >= 5 * 60 && totalMinutes < 7 * 60) {
    return STAGES.dawn;
  }
  if (totalMinutes >= 7 * 60 && totalMinutes < 11 * 60) {
    return STAGES.morning;
  }
  if (totalMinutes >= 11 * 60 && totalMinutes < 16 * 60) {
    return STAGES.afternoon;
  }
  if (totalMinutes >= 16 * 60 && totalMinutes < 18 * 60) {
    return STAGES['golden-sunset'];
  }
  if (totalMinutes >= 18 * 60 && totalMinutes < 19 * 60) {
    return STAGES['pink-twilight'];
  }
  if (totalMinutes >= 19 * 60 && totalMinutes < 20 * 60) {
    return STAGES['blue-hour'];
  }
  return STAGES.night;
}

/**
 * Find the part index within a stage that contains the given timestamp (seconds).
 * For Morning's anchor (0.00), this selects the second part (0.00-2.04).
 */
export function getPartIndexForTime(stage, timeS) {
  const parts = stage.parts;
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (timeS >= part.start && timeS < part.end) {
      return i;
    }
  }
  return 0;
}
