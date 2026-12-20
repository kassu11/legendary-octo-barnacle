import { fuse } from "@/utils/stringUtils.js";

// The group names of the last list, so a search change sends only the search
let groupNames = [];

onmessage = ({ data: { entries, maxScore, type, group, requestId, search } }) => {
  if (!entries) return postMessage({ requestId, matches: searchGroups(search) });
  const result = calculateGroups(entries, type);
  groupNames = [...new Set([...result.started.groups, ...result.planned.groups].map(group => group.name))];
  postMessage({ requestId, type, group, maxScore, ...result, matches: searchGroups(search) });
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
  return { totals: { count: 0, minutesWatched: 0, chaptersRead: 0 }, groups: {} };
}

function createGroup({ name, id }) {
  return {
    name,
    id,
    count: 0,
    meanScore: 0,
    minutesWatched: 0,
    chaptersRead: 0,
    mediaIds: [],
    ranks: {},
    scoreSum: 0,
    scoreCount: 0,
  };
}

// The entries have only the fields used here and the groups of the media, the media objects stay in the main thread
function calculateGroups(entries, type) {
  const started = createGroupSet();
  const planned = createGroupSet();
  const entryById = new Map();

  for (const entry of entries) {
    entryById.set(entry.id, entry);
    const isPlanned = entry.status === "PLANNING";
    const set = isPlanned ? planned : started;
    const minutesWatched = isPlanned
      ? entry.episodes * entry.duration
      : (entry.progress + entry.repeat * (entry.episodes || entry.progress)) * entry.duration;
    const chaptersRead = isPlanned ? entry.chapters : entry.progress + entry.repeat * (entry.chapters || entry.progress);

    set.totals.count++;
    set.totals.minutesWatched += minutesWatched;
    set.totals.chaptersRead += chaptersRead;

    for (const groupInfo of entry.groups) {
      const group = set.groups[groupInfo.name] ??= createGroup(groupInfo);
      group.count++;
      group.minutesWatched += minutesWatched;
      group.chaptersRead += chaptersRead;
      group.mediaIds.push(entry.id);
      if (entry.score > 0) {
        group.scoreSum += entry.score;
        group.scoreCount++;
      }
    }
  }

  const byScore = (a, b) => {
    const entryA = entryById.get(a), entryB = entryById.get(b);
    return entryB.score - entryA.score || entryB.popularity - entryA.popularity;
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
    for (const metric of ["count", "meanScore", type === "anime" ? "minutesWatched" : "chaptersRead"]) {
      sorted[metric] = groups.toSorted((a, b) => b[metric] - a[metric] || a.name.localeCompare(b.name));
      sorted[metric].forEach((group, i) => group.ranks[metric] = i + 1);
    }
    return { totals: set.totals, groups, sorted };
  };

  return { started: finishSet(started), planned: finishSet(planned) };
}
