import { profileColors } from "@/constants/profileColors.js";

export const maxScores = { POINT_100: 100, POINT_10_DECIMAL: 10, POINT_10: 10, POINT_5: 5, POINT_3: 3 };

export const mangaUnitLabel = mangaUnit => mangaUnit === "volumesRead" ? "Volumes" : "Chapters";

// The score and length groups of the stats charts. The media list filters by the same groups, so the charts can link to it
const lengthGroups = {
  anime: [[1, "1"], [6, "2-6"], [16, "7-16"], [28, "17-28"], [55, "29-55"], [100, "56-100"], [Infinity, "101+"]],
  manga: [[1, "1"], [9, "2-9"], [49, "10-49"], [99, "50-99"], [199, "100-199"], [499, "200-499"], [Infinity, "500+"]],
};
export const UNKNOWN_LENGTH = "Unknown";
export const lengthGroupNames = type => [...lengthGroups[type].map(([, name]) => name), UNKNOWN_LENGTH];
export const lengthGroup = (media, type) => {
  const length = type === "anime" ? media.episodes : media.chapters;
  return length ? lengthGroups[type].find(([max]) => length <= max)[1] : UNKNOWN_LENGTH;
};

export const scoreGroup = (score, scoreFormat) => {
  switch (scoreFormat) {
    case "POINT_100": return Math.max(5, Math.round(score / 5) * 5);
    case "POINT_10_DECIMAL": return Math.max(0.5, Math.round(score * 2) / 2);
    default: return score;
  }
};
// Highest score first, the description has every score that belongs to the group
export const scoreGroupOptions = scoreFormat => {
  const max = maxScores[scoreFormat] ?? 10;
  const options = [];
  if (scoreFormat === "POINT_100") {
    for (let score = max; score >= 5; score -= 5) options.push({ id: String(score), description: `${score === 5 ? 1 : score - 2}-${Math.min(score + 2, max)}` });
  } else if (scoreFormat === "POINT_10_DECIMAL") {
    for (let score = max; score >= 0.5; score -= 0.5) options.push({ id: String(score), description: `${score === 0.5 ? 0.1 : (score - 0.2).toFixed(1)}-${Math.min(score + 0.2, max).toFixed(1)}` });
  } else {
    for (let score = max; score >= 1; score--) options.push({ id: String(score), description: String(score) });
  }
  return options;
};

// The media list has the same search params, so the stats can link to the entries they count
export const STATS_FILTER_PARAMS = ["format", "userStatus", "countryOfOrigin", "year", "startedYear"];

const filterValues = {
  format: entry => entry.media.format,
  userStatus: entry => entry.status,
  countryOfOrigin: entry => entry.media.countryOfOrigin,
  year: entry => String(entry.media.startDate?.year),
  startedYear: entry => String(entry.startedAt?.year || entry.completedAt?.year),
};

// Excluded values have a "-" prefix
export function parseTokens(tokens) {
  const parsed = { include: [], exclude: [] };
  for (const token of tokens) {
    if (token[0] === "-") parsed.exclude.push(token.slice(1));
    else parsed.include.push(token);
  }
  return parsed;
}

export const matchesAny = ({ include, exclude }, test) => (!include.length || include.some(test)) && !exclude.some(test);

/**
 * @param {Object} entry
 * @param {Object<string, { include: string[], exclude: string[] }>} filters Parsed tokens by the names of STATS_FILTER_PARAMS
 */
export const matchesStatsFilters = (entry, filters) => STATS_FILTER_PARAMS.every(name => {
  const entryValue = filterValues[name](entry);
  return matchesAny(filters[name], value => value === entryValue);
});

export const parseStatsFilters = filters => Object.fromEntries(STATS_FILTER_PARAMS.map(name => [name, parseTokens(filters[name])]));

export function listStartedYears(collection) {
  const years = new Set();
  for (const list of collection.lists) {
    for (const entry of list.entries) {
      const year = entry.startedAt?.year || entry.completedAt?.year;
      if (year) years.add(year);
    }
  }
  return [...years].sort((a, b) => b - a).map(String);
}

/**
 * Planned entries have no progress, so their progress is the full length of the media.
 * The progress of a repeating entry is from the current repeat, so the first time is the full length
 */
export function entryProgress(entry, includeRepeats) {
  const { media, status } = entry;
  const repeat = status === "PLANNING" ? 0 : entry.repeat || 0;
  const count = (progress, length) => {
    if (status === "PLANNING") return { first: length, repeated: 0 };
    if (status === "REPEATING" && length) return { first: length, repeated: repeat * length + progress };
    return { first: progress, repeated: repeat * (length || progress) };
  };

  const duration = media.duration || 0;
  const episodes = count(entry.progress || 0, media.episodes || 0);
  const chapters = count(entry.progress || 0, media.chapters || 0);
  const volumes = count(entry.progressVolumes || 0, media.volumes || 0);
  const total = ({ first, repeated }) => includeRepeats ? first + repeated : first;
  return {
    episodes: total(episodes),
    minutes: total(episodes) * duration,
    chapters: total(chapters),
    volumes: total(volumes),
    repeats: repeat,
    repeatedMinutes: episodes.repeated * duration,
    repeatedChapters: chapters.repeated,
    repeatedVolumes: volumes.repeated,
  };
}

export const statsUserColor = user => `oklch(from ${profileColors[user.options.profileColor] || user.options.profileColor} clamp(.6, l, .8) c h)`;
