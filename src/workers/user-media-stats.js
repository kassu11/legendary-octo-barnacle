import { entryProgress, lengthGroup, lengthGroupNames, listStartedYears, matchesStatsFilters, maxScores, parseStatsFilters, scoreGroup } from "@/utils/userStatsUtils.js";

// The list data is sent only when it changes. Filter changes send only the filters
let collection;
let startedYears;

onmessage = ({ data: { data, ...request } }) => {
  if (data) {
    collection = data;
    startedYears = listStartedYears(data);
  }
  postMessage({ ...request, startedYears, stats: calculateStats(request.type, parseStatsFilters(request.filters), request.includeRepeats) });
}

const seasonOrder = ["WINTER", "SPRING", "SUMMER", "FALL"];

function addToGroup(groups, key, labels, entry, progress) {
  const group = groups[key] ??= {
    ...labels,
    count: 0,
    meanScore: 0,
    minutesWatched: 0,
    chaptersRead: 0,
    volumesRead: 0,
    scoreSum: 0,
    scoreCount: 0,
  };
  group.count++;
  group.minutesWatched += progress.minutes;
  group.chaptersRead += progress.chapters;
  group.volumesRead += progress.volumes;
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

function calculateStats(type, filters, includeRepeats) {
  const scoreFormat = collection.user.mediaListOptions.scoreFormat;
  const maxScore = maxScores[scoreFormat] ?? 10;

  const totals = {
    count: 0,
    plannedCount: 0,
    scoredCount: 0,
    episodesWatched: 0,
    minutesWatched: 0,
    chaptersRead: 0,
    volumesRead: 0,
    repeats: 0,
    repeatedCount: 0,
    repeatedMinutes: 0,
    repeatedChapters: 0,
    repeatedVolumes: 0,
    meanScore: 0,
    standardDeviation: 0,
    scoreDelta: 0,
  };
  const scores = [];
  let scoreDeltaSum = 0, scoreDeltaCount = 0;
  const groups = { formats: {}, statuses: {}, scores: {}, lengths: {}, releaseYears: {}, seasons: {}, startYears: {}, countries: {} };

  // Custom lists repeat the entries of the status lists, and entries hidden from the status lists are only in the custom lists
  const countedMediaIds = new Set();
  for (const list of collection.lists) {
    for (const entry of list.entries) {
      const { media } = entry;
      if (countedMediaIds.has(media.id)) continue;
      countedMediaIds.add(media.id);
      if (!matchesStatsFilters(entry, filters)) continue;

      const progress = entryProgress(entry, includeRepeats);
      addToGroup(groups.statuses, entry.status, { status: entry.status }, entry, progress);
      if (entry.status === "PLANNING") {
        totals.plannedCount++;
        continue;
      }

      totals.count++;
      totals.episodesWatched += progress.episodes;
      totals.minutesWatched += progress.minutes;
      totals.chaptersRead += progress.chapters;
      totals.volumesRead += progress.volumes;
      totals.repeats += progress.repeats;
      if (progress.repeats) totals.repeatedCount++;
      totals.repeatedMinutes += progress.repeatedMinutes;
      totals.repeatedChapters += progress.repeatedChapters;
      totals.repeatedVolumes += progress.repeatedVolumes;
      if (entry.score > 0) {
        scores.push(entry.score);
        const score = scoreGroup(entry.score, scoreFormat);
        addToGroup(groups.scores, score, { label: score }, entry, progress);
        if (media.averageScore) {
          scoreDeltaSum += entry.score * 100 / maxScore - media.averageScore;
          scoreDeltaCount++;
        }
      }

      const length = lengthGroup(media, type);
      addToGroup(groups.lengths, length, { label: length }, entry, progress);
      if (media.format) addToGroup(groups.formats, media.format, { format: media.format }, entry, progress);
      if (media.countryOfOrigin) addToGroup(groups.countries, media.countryOfOrigin, { country: media.countryOfOrigin }, entry, progress);
      const releaseYear = media.startDate?.year;
      if (releaseYear) addToGroup(groups.releaseYears, releaseYear, { year: releaseYear }, entry, progress);
      const { season, seasonYear } = media;
      if (season && seasonYear) addToGroup(groups.seasons, season + seasonYear, { year: seasonYear, season }, entry, progress);
      const startYear = entry.startedAt?.year || entry.completedAt?.year;
      if (startYear) addToGroup(groups.startYears, startYear, { year: startYear }, entry, progress);
    }
  }

  if (scores.length) {
    let scoreSum = 0;
    for (const score of scores) scoreSum += score;
    const mean = scoreSum / scores.length;
    let squaredDifferenceSum = 0;
    for (const score of scores) squaredDifferenceSum += (score - mean) ** 2;
    totals.scoredCount = scores.length;
    totals.meanScore = mean;
    totals.standardDeviation = Math.sqrt(squaredDifferenceSum / scores.length);
  }
  if (scoreDeltaCount) totals.scoreDelta = scoreDeltaSum / scoreDeltaCount;

  const byCount = (a, b) => b.count - a.count;
  const byYear = (a, b) => a.year - b.year;
  const lengthOrder = lengthGroupNames(type);
  return {
    ...totals,
    formats: finishGroups(groups.formats, byCount),
    statuses: finishGroups(groups.statuses, byCount),
    countries: finishGroups(groups.countries, byCount),
    scores: finishGroups(groups.scores, (a, b) => a.label - b.label),
    lengths: finishGroups(groups.lengths, (a, b) => lengthOrder.indexOf(a.label) - lengthOrder.indexOf(b.label)),
    releaseYears: finishGroups(groups.releaseYears, byYear),
    seasons: finishGroups(groups.seasons, (a, b) => a.year - b.year || seasonOrder.indexOf(a.season) - seasonOrder.indexOf(b.season)),
    startYears: finishGroups(groups.startYears, byYear),
  };
}
