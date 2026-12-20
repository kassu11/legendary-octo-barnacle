onmessage = ({ data: { data, type, cacheKey } }) => {
  postMessage({ cacheKey, type, stats: calculateStats(data, type) });
}

const scoreBuckets = {
  POINT_100: score => Math.max(5, Math.round(score / 5) * 5),
  POINT_10_DECIMAL: score => Math.max(0.5, Math.round(score * 2) / 2),
};

const animeLengthBuckets = [[1, "1"], [6, "2-6"], [16, "7-16"], [28, "17-28"], [55, "29-55"], [100, "56-100"], [Infinity, "101+"]];
const mangaLengthBuckets = [[1, "1"], [9, "2-9"], [49, "10-49"], [99, "50-99"], [199, "100-199"], [499, "200-499"], [Infinity, "500+"]];

function createGroup(key, value) {
  return {
    [key]: value,
    count: 0,
    meanScore: 0,
    minutesWatched: 0,
    minutesWatchedWithoutRepeats: 0,
    chaptersRead: 0,
    chaptersReadWithoutRepeats: 0,
    volumesRead: 0,
    volumesReadWithoutRepeats: 0,
    mediaIds: [],
    scoreSum: 0,
    scoreCount: 0,
  };
}

function addToGroup(groups, key, value, entry, progress) {
  if (value === null || value === undefined) return;
  groups[value] ??= createGroup(key, value);
  const group = groups[value];
  group.count++;
  group.mediaIds.push(entry.media.id);
  group.minutesWatched += progress.minutes;
  group.minutesWatchedWithoutRepeats += progress.minutesWithoutRepeats;
  group.chaptersRead += progress.chapters;
  group.chaptersReadWithoutRepeats += progress.chaptersWithoutRepeats;
  group.volumesRead += progress.volumes;
  group.volumesReadWithoutRepeats += progress.volumesWithoutRepeats;
  if (entry.score > 0) {
    group.scoreSum += entry.score;
    group.scoreCount++;
  }
}

function finishGroups(groups, compare) {
  const list = Object.values(groups);
  for (const group of list) {
    group.meanScore = group.scoreCount ? Math.round(group.scoreSum / group.scoreCount * 100) / 100 : 0;
    delete group.scoreSum;
    delete group.scoreCount;
  }
  return list.sort(compare);
}

// Planned entries have no progress, so their totals are the full length of the media
function entryProgress(entry, isPlanned) {
  const { media } = entry;
  const repeat = entry.repeat || 0;
  const duration = media.duration || 0;
  const episodes = isPlanned ? media.episodes || 0 : entry.progress || 0;
  const chapters = isPlanned ? media.chapters || 0 : entry.progress || 0;
  const volumes = isPlanned ? media.volumes || 0 : entry.progressVolumes || 0;
  return {
    episodes: episodes + repeat * (media.episodes || episodes),
    minutesWithoutRepeats: episodes * duration,
    minutes: (episodes + repeat * (media.episodes || episodes)) * duration,
    chaptersWithoutRepeats: chapters,
    chapters: chapters + repeat * (media.chapters || chapters),
    volumesWithoutRepeats: volumes,
    volumes: volumes + repeat * (media.volumes || volumes),
  };
}

function calculateStats(collection, type) {
  const scoreFormat = collection.user.mediaListOptions.scoreFormat;
  const scoreBucket = scoreBuckets[scoreFormat] ?? (score => score);
  const lengthBuckets = type === "anime" ? animeLengthBuckets : mangaLengthBuckets;

  const totals = {
    count: 0,
    episodesWatched: 0,
    minutesWatched: 0,
    minutesWatchedWithoutRepeats: 0,
    chaptersRead: 0,
    chaptersReadWithoutRepeats: 0,
    volumesRead: 0,
    volumesReadWithoutRepeats: 0,
    meanScore: 0,
    standardDeviation: 0,
  };
  const scores = [];
  const groups = { formats: {}, statuses: {}, scores: {}, lengths: {}, releaseYears: {}, startYears: {}, countries: {} };

  // Custom lists repeat the entries of the status lists, and entries hidden from the status lists are only in the custom lists
  const countedMediaIds = new Set();
  for (const list of collection.lists) {
    for (const entry of list.entries) {
      const { media } = entry;
      if (countedMediaIds.has(media.id)) continue;
      countedMediaIds.add(media.id);

      const isPlanned = entry.status === "PLANNING";
      const progress = entryProgress(entry, isPlanned);
      addToGroup(groups.statuses, "status", entry.status, entry, progress);
      if (isPlanned) continue;

      totals.count++;
      totals.episodesWatched += progress.episodes;
      totals.minutesWatched += progress.minutes;
      totals.minutesWatchedWithoutRepeats += progress.minutesWithoutRepeats;
      totals.chaptersRead += progress.chapters;
      totals.chaptersReadWithoutRepeats += progress.chaptersWithoutRepeats;
      totals.volumesRead += progress.volumes;
      totals.volumesReadWithoutRepeats += progress.volumesWithoutRepeats;
      if (entry.score > 0) {
        scores.push(entry.score);
        addToGroup(groups.scores, "score", scoreBucket(entry.score), entry, progress);
      }

      const length = type === "anime" ? media.episodes : media.chapters;
      const lengthBucket = length ? lengthBuckets.find(([max]) => length <= max)[1] : "Unknown";
      addToGroup(groups.lengths, "length", lengthBucket, entry, progress);
      addToGroup(groups.formats, "format", media.format, entry, progress);
      addToGroup(groups.countries, "country", media.countryOfOrigin, entry, progress);
      addToGroup(groups.releaseYears, "releaseYear", media.startDate?.year, entry, progress);
      addToGroup(groups.startYears, "startYear", entry.startedAt?.year || entry.completedAt?.year, entry, progress);
    }
  }

  if (scores.length) {
    let scoreSum = 0;
    for (const score of scores) scoreSum += score;
    const mean = scoreSum / scores.length;
    let squaredDifferenceSum = 0;
    for (const score of scores) squaredDifferenceSum += (score - mean) ** 2;
    totals.meanScore = mean;
    totals.standardDeviation = Math.sqrt(squaredDifferenceSum / scores.length);
  }

  const byCount = (a, b) => b.count - a.count;
  const lengthOrder = Object.fromEntries(lengthBuckets.map(([, label], i) => [label, i]));
  return {
    ...totals,
    formats: finishGroups(groups.formats, byCount),
    statuses: finishGroups(groups.statuses, byCount),
    countries: finishGroups(groups.countries, byCount),
    scores: finishGroups(groups.scores, (a, b) => a.score - b.score),
    lengths: finishGroups(groups.lengths, (a, b) => (lengthOrder[a.length] ?? Infinity) - (lengthOrder[b.length] ?? Infinity)),
    releaseYears: finishGroups(groups.releaseYears, (a, b) => a.releaseYear - b.releaseYear),
    startYears: finishGroups(groups.startYears, (a, b) => a.startYear - b.startYear),
  };
}
