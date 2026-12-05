import { plural } from "./formatUtils";
import { weekInSeconds } from "@/constants/time.js";

export function formatMSToString(ms) {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)} m ${Math.floor(ms / 1000) % 60} s`;
  return `${Math.floor(ms / 3_600_000)} h ${Math.floor(ms / 60_000) % 60} m ${Math.floor(ms / 1000) % 60} s`;
}

export function formatSecondsToLongString(s) {
  let h = Math.floor(s / 60);
  let m = s % 60;

  if (h && m) return `${h} hour${plural(h)}, ${m} min${plural(m)}`;
  if (h) return `${h} hour${plural(h)}`;
  return `${m} min${plural(m)}`;
}

export function timeStringToMs(string) {
  let sum = 0;

  string.replace(/(\d+)ms/, (_, num) => sum += +num                         );
  string.replace(/(\d+)s/,  (_, num) => sum += +num * 1_000                 );
  string.replace(/(\d+)m/,  (_, num) => sum += +num * 60_000                );
  string.replace(/(\d+)h/,  (_, num) => sum += +num * 60_000 * 60           );
  string.replace(/(\d+)d/,  (_, num) => sum += +num * 60_000 * 60 * 24      );
  string.replace(/(\d+)w/,  (_, num) => sum += +num * 60_000 * 60 * 24 * 7  );
  string.replace(/(\d+)M/,  (_, num) => sum += +num * 60_000 * 60 * 24 * 31 );
  string.replace(/(\d+)y/,  (_, num) => sum += +num * 60_000 * 60 * 24 * 365);

  return sum;
}

// Airing times in the cache can be weeks old, so assume that the series has kept releasing weekly since then
export function skipAiredEpisodes(media, now) {
  if (!(media.nextAiringEpisode?.airingAt < now)) return;
  // How many episodes can still air (if not known cap to 99999)
  const max = Math.max((media.episodes || 99999) - media.nextAiringEpisode.episode, 0);
  const weeksBehind = Math.min(Math.ceil((now - media.nextAiringEpisode.airingAt) / weekInSeconds), max);
  if (weeksBehind === max) {
    media.nextAiringEpisode = null;
  } else {
    media.nextAiringEpisode.airingAt += weekInSeconds * weeksBehind;
    media.nextAiringEpisode.episode += weeksBehind;
  }
}
