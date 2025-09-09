export const APP_NAME = import.meta.env.VITE_APP_NAME || 'Video Subtitles AI';
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';
// Maximum allowed video duration (in minutes) for uploads
export const MAX_VIDEO_DURATION_MINUTES = (() => {
  const raw = import.meta.env.VITE_MAX_VIDEO_MINUTES ?? import.meta.env.VITE_MAX_VIDEO_DURATION_MINUTES;
  const parsed = Number(raw);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return 60;
})();

