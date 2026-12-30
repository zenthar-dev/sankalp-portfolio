/**
 * Sakura Shrine stage table and visitor local-time mapping.
 *
 * Single source of truth for the shared 45-second video loop:
 * - Zero server-side time, IP lookup, or hardcoded timezone offsets.
 * - Uses only the visitor's browser local Date (including DST).
 */

export const VIDEO_SRC = '/media/sakura-shrine-cycle.mp4';
export const POSTER_SRC = '/media/sakura-shrine-poster.png';
export const CYCLE_DURATION_S = 45.0;
export const DEFAULT_STAGE_ID = 'afternoon';

/**
 * Baked-in Sakura Spirit window inside Night (fixed 3.36 s duration, 202 frames @ 60 fps).
 * Sits clear of Night's opening 1.00 s (32.52-33.52) and closing 1.00 s dissolve (38.60-39.60).
 */
export const SPIRIT_WINDOW = Object.freeze({
  start: 33.52,
  end: 36.88,
  duration: 3.36,
});

/**
 * Each stage defines its preferred anchor timestamp (seconds) and playback range
 * inside the shared 45.00 s video file.
 */
export const STAGES = Object.freeze({
  morning: Object.freeze({
    id: 'morning',
    label: 'Morning',
    anchor: 3.0,
    parts: Object.freeze([Object.freeze({ start: 0.0, end: 6.0 })]),
  }),
  afternoon: Object.freeze({
    id: 'afternoon',
    label: 'Afternoon',
    anchor: 9.66,
    parts: Object.freeze([Object.freeze({ start: 6.0, end: 13.32 })]),
  }),
  'golden-sunset': Object.freeze({
    id: 'golden-sunset',
    label: 'Golden Sunset',
    anchor: 16.8,
    parts: Object.freeze([Object.freeze({ start: 13.32, end: 20.28 })]),
  }),
  'pink-twilight': Object.freeze({
    id: 'pink-twilight',
    label: 'Pink Twilight',
    anchor: 23.34,
    parts: Object.freeze([Object.freeze({ start: 20.28, end: 26.4 })]),
  }),
  'blue-hour': Object.freeze({
    id: 'blue-hour',
    label: 'Blue Hour',
    anchor: 29.46,
    parts: Object.freeze([Object.freeze({ start: 26.4, end: 32.52 })]),
  }),
  night: Object.freeze({
    id: 'night',
    label: 'Night',
    anchor: 36.06,
    parts: Object.freeze([Object.freeze({ start: 32.52, end: 39.6 })]),
  }),
  dawn: Object.freeze({
    id: 'dawn',
    label: 'Dawn',
    anchor: 42.3,
    parts: Object.freeze([Object.freeze({ start: 39.6, end: 45.0 })]),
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
