import { fuse } from "@/utils/stringUtils.js";
import { entryProgress, listStartedYears, matchesStatsFilters, maxScores, parseStatsFilters } from "@/utils/userStatsUtils.js";

// Same limit as the tag filter of the user media list
const MIN_TAG_RANK = 50;

// The list data is sent only when it changes, and a search change sends only the search
let collection;
let startedYears;
let groupNames = [];

onmessage = ({ data: { data, search, ...request } }) => {
  if (data) {
    collection = data;
    startedYears = listStartedYears(data);
  }
  if (!request.filters) return postMessage({ ...request, matches: searchGroups(search) });

  const result = calculateGroups(request.type, request.group, parseStatsFilters(request.filters), request.includeRepeats);
  groupNames = [...new Set([...result.started.groups, ...result.planned.groups].map(group => group.name))];
  const maxScore = maxScores[collection.user.mediaListOptions.scoreFormat] ?? 10;
  postMessage({ ...request, startedYears, maxScore, ...result, matches: searchGroups(search) });
};

function searchGroups(search) {
  const searchRegex = fuse(search);
  if (!searchRegex) return null;
  const matches = new Set();
  for (const name of groupNames) {
    if (searchRegex.test(name)) matches.add(name);
  }
  return matches;
}

const MEDIA_PER_GROUP = 5;

function createGroupSet() {
  return { totals: { count: 0, minutesWatched: 0, chaptersRead: 0, volumesRead: 0 }, groups: {} };
}

function createGroup({ name, id }) {
  return {
    name,
    id,
    count: 0,
    meanScore: 0,
    minutesWatched: 0,
    chaptersRead: 0,
    volumesRead: 0,
    mediaIds: [],
    ranks: {},
    scoreSum: 0,
    scoreCount: 0,
  };
}

function mediaGroups(media, group) {
  switch (group) {
    case "genre": return media.genres.map(name => ({ name }));
    case "tag": return media.tags.filter(tag => tag.rank > MIN_TAG_RANK);
    case "studio": return media.studios.edges.filter(studio => studio.isMain).map(studio => studio.node);
  }
}

function calculateGroups(type, group, filters, includeRepeats) {
  const started = createGroupSet();
  const planned = createGroupSet();
  const entryById = new Map();

  // Custom lists repeat the entries of the status lists, and entries hidden from the status lists are only in the custom lists
  for (const list of collection.lists) {
    for (const entry of list.entries) {
      const { media } = entry;
      if (entryById.has(media.id)) continue;
      entryById.set(media.id, entry);
      if (!matchesStatsFilters(entry, filters)) continue;

      const set = entry.status === "PLANNING" ? planned : started;
      const progress = entryProgress(entry, includeRepeats);
      set.totals.count++;
      set.totals.minutesWatched += progress.minutes;
      set.totals.chaptersRead += progress.chapters;
      set.totals.volumesRead += progress.volumes;

      for (const groupInfo of mediaGroups(media, group)) {
        const mediaGroup = set.groups[groupInfo.name] ??= createGroup(groupInfo);
        mediaGroup.count++;
        mediaGroup.minutesWatched += progress.minutes;
        mediaGroup.chaptersRead += progress.chapters;
        mediaGroup.volumesRead += progress.volumes;
        mediaGroup.mediaIds.push(media.id);
        if (entry.score > 0) {
          mediaGroup.scoreSum += entry.score;
          mediaGroup.scoreCount++;
        }
      }
    }
  }

  const byScore = (a, b) => {
    const entryA = entryById.get(a), entryB = entryById.get(b);
    return (entryB.score || 0) - (entryA.score || 0) || (entryB.media.popularity || 0) - (entryA.media.popularity || 0);
  };
  const finishSet = set => {
    const groups = Object.values(set.groups);
    for (const group of groups) {
      group.meanScore = group.scoreCount ? Math.round(group.scoreSum / group.scoreCount * 100) / 100 : 0;
      group.mediaIds = group.mediaIds.sort(byScore).slice(0, MEDIA_PER_GROUP);
      delete group.scoreSum;
      delete group.scoreCount;
    }
    // The sorted lists have the same group objects, and the message keeps them as the same objects
    const sorted = {};
    for (const metric of ["count", "meanScore", ...(type === "anime" ? ["minutesWatched"] : ["chaptersRead", "volumesRead"])]) {
      sorted[metric] = groups.toSorted((a, b) => b[metric] - a[metric] || a.name.localeCompare(b.name));
      sorted[metric].forEach((group, i) => group.ranks[metric] = i + 1);
    }
    return { totals: set.totals, groups, sorted };
  };

  return { started: finishSet(started), planned: finishSet(planned) };
}
