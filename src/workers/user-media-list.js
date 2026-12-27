import { fuse } from "@/utils/stringUtils.js";
import { COMBINED_LIST } from "@/constants/mediaLists.js";
import { skipAiredEpisodes } from "@/utils/timeUtils.js";
import { lengthGroup, maxScores, scoreGroup } from "@/utils/userStatsUtils.js";

// The list data is sent only when it changes. Filter changes send only the filters, and the result has the indexes of the entries
let entries = [];
let lists = [];
let mediaType;
let scoreFormat;

onmessage = ({ data: { data, type, ...filtering } }) => {
  const prepared = data ? prepareMediaListData(data, type) : undefined;
  const result = filterMediaListData(filtering);
  postMessage({ prepared, ...result }, result.lists.map(list => list.entryIds.buffer));
}

const tokenFilters = ["format", "status", "countryOfOrigin", "length", "year", "season", "seasonYear", "scoreRange", "startedYear", "completedYear", "genre", "userStatus", "studio", "tag"];

// Excluded values have a "-" prefix
function parseTokens(tokens) {
  const parsed = { include: [], exclude: [] };
  for (const token of tokens) {
    if (token[0] === "-") parsed.exclude.push(token.slice(1));
    else parsed.include.push(token);
  }
  return parsed;
}

const matchesAny = ({ include, exclude }, test) => (!include.length || include.some(test)) && !exclude.some(test);
const matchesAll = ({ include, exclude }, test) => include.every(test) && !exclude.some(test);
// "true" keeps the entries that match, "false" keeps the ones that don't and any other value doesn't filter
const matchesToggle = (value, matches) => (value !== "true" && value !== "false") || matches === (value === "true");

function prepareMediaListData(listData, type) {
  const tagsSet = new Set();
  const studiosSet = new Set();
  const startedYears = new Set();
  const completedYears = new Set();
  mediaType = type;
  scoreFormat = listData.user.mediaListOptions.scoreFormat;
  const maxScore = maxScores[scoreFormat] ?? 10;
  const now = Date.now() / 1000;
  const indecies = {};
  entries = [];
  lists = listData.lists.map((list, i) => {
    const entryIds = list.entries.map((entry, j) => {
      const startedYear = entry.startedAt?.year || entry.completedAt?.year;
      const completedYear = entry.completedAt?.year || entry.startedAt?.year;
      if (startedYear) startedYears.add(startedYear);
      if (completedYear) completedYears.add(completedYear);
      skipAiredEpisodes(entry.media, now);
      entry.scoreDelta = entry.score && entry.media.averageScore ? entry.score * 100 / maxScore - entry.media.averageScore : null;
      indecies[entry.media.id] ??= [];
      indecies[entry.media.id].push([i, j]);
      for (const studio of entry.media.studios.edges) {
        if (studio.isMain) {
          studiosSet.add(studio.node.name);
        } else {
          break;
        }
      }
      for (const tag of entry.media.tags) {
        if (tag.rank > 50) {
          tagsSet.add(tag.name);
        } else {
          break;
        }
      }
      return entries.push(entry) - 1;
    });
    list.entryIds = entryIds;
    delete list.entries;
    return list;
  });

  // Sorting the lists doesn't break the indecies, they point to the lists of the cached response that the edits mutate
  const sectionOrder = listData.user.mediaListOptions[type === "anime" ? "animeList" : "mangaList"].sectionOrder;
  const sectionSortOrder = Object.fromEntries(Object.entries(sectionOrder).map(([key, val]) => ([val, +key])));
  lists.sort((a, b) => (sectionSortOrder[a.name] ?? sectionOrder.length) - (sectionSortOrder[b.name] ?? sectionOrder.length));

  return {
    entries,
    indecies,
    studios: Array.from(studiosSet).sort(),
    tags: Array.from(tagsSet).sort(),
    startedYears: Array.from(startedYears).sort((a, b) => b - a).map(String),
    completedYears: Array.from(completedYears).sort((a, b) => b - a).map(String),
  };
}

function filterMediaListData(options) {
  options.searchRegex = fuse(options.search);
  for (const name of tokenFilters) {
    options[name] = parseTokens(options[name]);
  }

  const mediaSet = new Set();
  const sortFunction = generateSortFunction(options.sort);
  const sortById = (a, b) => sortFunction(entries[a], entries[b]);
  const filteredLists = lists.map(list => {
    const entryIds = [];
    for (const id of list.entryIds) {
      if (!filter(entries[id], options)) continue;
      mediaSet.add(entries[id].media.id);
      entryIds.push(id);
    }
    return { ...list, entryIds: entryIds.sort(sortById) };
  });

  // With the list order sort first, the sorted lists are already in the right order
  const [firstSort] = options.sort;
  const seenMedia = new Set();
  const combinedIds = [];
  for (const list of firstSort === "list_reverse" ? filteredLists.toReversed() : filteredLists) {
    for (const id of list.entryIds) {
      if (seenMedia.has(entries[id].media.id)) continue;
      seenMedia.add(entries[id].media.id);
      combinedIds.push(id);
    }
  }
  if (firstSort !== "list" && firstSort !== "list_reverse") combinedIds.sort(sortById);
  filteredLists.unshift({ name: COMBINED_LIST, isCustomList: false, isCompletedList: false, entryIds: combinedIds });

  for (const list of filteredLists) {
    list.entryIds = Int32Array.from(list.entryIds);
  }

  return { total: mediaSet.size, lists: filteredLists };
}
// Sort values are "field" or "field_reverse", later fields settle the ties of the earlier ones
function generateSortFunction(sort) {
  const comparators = sort.flatMap(value => {
    const reversed = value.endsWith("_reverse");
    const compare = sortFields[reversed ? value.slice(0, -"_reverse".length) : value];
    if (!compare) return [];
    return reversed ? (a, b) => compare(b, a) : compare;
  });
  if (!comparators.length) comparators.push(sortFunctions.score);
  comparators.push(sortFunctions.title, sortFunctions.score);

  return (a, b) => {
    for (const compare of comparators) {
      const result = compare(a, b);
      if (result) return result;
    }
    return 0;
  };
}

// Same order as localeCompare, but much faster when the list has many titles to compare
const titleCollator = new Intl.Collator();

const sortFunctions = {
  "score": (a, b) => (b.score || 0) - (a.score || 0),
  "title": (a, b) => titleCollator.compare(a.media.title.userPreferred, b.media.title.userPreferred),
  "progress": (a, b) => (b.progress || 0) - (a.progress || 0),
  "updatedAt": (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
  "startedAt": (a, b) => (b.startedAt?.year || 0) - (a.startedAt?.year || 0) || (b.startedAt?.month || 0) - (a.startedAt?.month || 0) || (b.startedAt?.day || 0) - (a.startedAt?.day || 0),
  "completedAt": (a, b) => (b.completedAt?.year || 0) - (a.completedAt?.year || 0) || (b.completedAt?.month || 0) - (a.completedAt?.month || 0) || (b.completedAt?.day || 0) - (a.completedAt?.day || 0),
  "releaseDate": (a, b) => (b.media.startDate?.year || 0) - (a.media.startDate?.year || 0) || (b.media.startDate?.month || 0) - (a.media.startDate?.month || 0) || (b.media.startDate?.day || 0) - (a.media.startDate?.day || 0),
  "averageScore": (a, b) => (b.media.averageScore || 0) - (a.media.averageScore || 0),
  "popularity": (a, b) => (b.media.popularity || 0) - (a.media.popularity || 0),
  "scoreDelta": (a, b) => a.scoreDelta === b.scoreDelta ? 0 : (b.scoreDelta ?? -Infinity) - (a.scoreDelta ?? -Infinity),
  "repeat": (a, b) => (b.repeat || 0) - (a.repeat || 0),
}

const sortFields = {
  ...sortFunctions,
  "startedAt": (a, b) => sortFunctions.startedAt(a, b) || sortFunctions.completedAt(a, b),
  "completedAt": (a, b) => sortFunctions.completedAt(a, b) || sortFunctions.updatedAt(a, b),
  "repeat": (a, b) => sortFunctions.repeat(a, b) || sortFunctions.progress(a, b),
}

function filter(entry, filterObject) {
  if (filterObject.searchRegex) search: {
    const { title, synonyms } = entry.media;
    if (filterObject.searchRegex.test(title.userPreferred)) { break search; }
    if (title.native && filterObject.searchRegex.test(title.native)) { break search; }
    if (title.english && filterObject.searchRegex.test(title.english)) { break search; }
    if (title.romaji && filterObject.searchRegex.test(title.romaji)) { break search; }
    if (synonyms?.some(synonym => filterObject.searchRegex.test(synonym))) { break search; }
    return false;
  }

  if (!matchesAny(filterObject.format, format => format === entry.media.format)) {
    return false;
  }
  if (!matchesAny(filterObject.status, status => status === entry.media.status)) {
    return false;
  }
  if (!matchesAny(filterObject.countryOfOrigin, country => country === entry.media.countryOfOrigin)) {
    return false;
  }
  if (!matchesAny(filterObject.year, year => year === String(entry.media.startDate?.year))) {
    return false;
  }
  if (!matchesAny(filterObject.season, season => season === entry.media.season)) {
    return false;
  }
  if (!matchesAny(filterObject.seasonYear, year => year === String(entry.media.seasonYear))) {
    return false;
  }
  if (!matchesAny(filterObject.length, length => length === lengthGroup(entry.media, mediaType))) {
    return false;
  }
  if (!matchesAny(filterObject.scoreRange, score => entry.score > 0 && score === String(scoreGroup(entry.score, scoreFormat)))) {
    return false;
  }
  if (!matchesToggle(filterObject.isAdult, !!entry.media.isAdult)) {
    return false;
  }
  // Entry needs to have all the included genres and tags, other filters match any of the included values.
  // Entry can't have any of the excluded values
  if (!matchesAll(filterObject.genre, genre => entry.media.genres.includes(genre))) {
    return false;
  }
  if (!matchesAny(filterObject.userStatus, status => status === entry.status)) {
    return false;
  }
  if (filterObject.mediaIdIn && !filterObject.mediaIdIn.has(entry.media.id)) {
    return false;
  }
  if (filterObject.mediaIdNotIn?.has(entry.media.id)) {
    return false;
  }
  if (!matchesAny(filterObject.startedYear, year => year === String(entry.startedAt?.year || entry.completedAt?.year))) {
    return false;
  }
  if (!matchesAny(filterObject.completedYear, year => year === String(entry.completedAt?.year || entry.startedAt?.year))) {
    return false;
  }
  if (!matchesToggle(filterObject.private, !!entry.private)) {
    return false;
  }
  if (!matchesToggle(filterObject.notes, !!entry.notes)) {
    return false;
  }
  if (!matchesToggle(filterObject.repeat, entry.repeat > 0)) {
    return false;
  }
  if (!matchesToggle(filterObject.startDate, !!entry.startedAt?.year)) {
    return false;
  }
  if (!matchesToggle(filterObject.endDate, !!entry.completedAt?.year)) {
    return false;
  }
  if (!matchesToggle(filterObject.score, entry.score > 0)) {
    return false;
  }
  if (!matchesToggle(filterObject.advancedScores, Object.values(entry.advancedScores ?? {}).some(score => score > 0))) {
    return false;
  }
  if (!matchesToggle(filterObject.unfinished, isUnfinished(entry))) {
    return false;
  }
  if (!matchesToggle(filterObject.behind, entry.progress < entry.media.nextAiringEpisode?.episode - 1)) {
    return false;
  }
  if (!matchesAny(filterObject.studio, name => entry.media.studios.edges.some(studio => studio.isMain && studio.node.name === name))) {
    return false;
  }
  if (!matchesAll(filterObject.tag, name => entry.media.tags.some(tag => tag.rank > 50 && tag.name === name))) {
    return false;
  }

  return true;
}

// Media without a known length can't be finished
function isUnfinished({ media, progress, progressVolumes }) {
  if (media.type === "ANIME") return !media.episodes || progress < media.episodes;
  if (media.format === "NOVEL") return !media.volumes || progressVolumes < media.volumes;
  return !media.chapters || progress < media.chapters;
}
