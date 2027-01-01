import { unwrap } from "solid-js/store";
import { authedUserId, globalEdits, mediaEditNewerThan } from "@/state/globalState.js";
import { capitalize } from "@/utils/formatUtils.js";
import { asserts } from "@/utils/utils.js";

function convertStatusToListName(status, type) {
  switch (status) {
    case "COMPLETED": case "DROPPED": case "PAUSED": case "PLANNING":
      return capitalize(status);
    case "CURRENT":
      return type === "anime" ? "Watching" : "Reading";
    case "REPEATING":
      return type === "anime" ? "Rewatching" : "Rereading";
    default:
      asserts.throwAssert("Unknown status: " + status);
  }
}

const isInList = (entry, list, type) => list.isCustomList
  ? !!entry.customLists?.[list.name]
  : !entry.hiddenFromStatusLists && list.name === convertStatusToListName(entry.status, type);

/**
 * Applies the session edits of the viewer on top of a cached list, so the list doesn't need a refetch after an edit.
 * Edited entries stay in place in the lists they still belong to, so the indexes of the other entries don't change.
 * Lists of other users are returned as they are
 * @param {Object} [collection] MediaListCollection
 * @param {number} modified Response time of the collection
 * @param {"anime" | "manga"} type
 */
export function applyMediaListEdits(collection, modified, type) {
  if (!collection || collection.user.id !== authedUserId()) return collection;

  const lists = collection.lists.map(list => ({ ...list, entries: [] }));
  const editedEntries = new Map();
  collection.lists.forEach((list, listIndex) => {
    for (const entry of list.entries) {
      const edit = mediaEditNewerThan(entry.media.id, modified);
      if (edit === undefined) {
        lists[listIndex].entries.push(entry);
        continue;
      }
      if (!editedEntries.has(entry.media.id)) editedEntries.set(entry.media.id, edit && { ...entry, ...unwrap(edit), media: entry.media });
      const editedEntry = editedEntries.get(entry.media.id);
      if (editedEntry && isInList(editedEntry, list, type)) lists[listIndex].entries.push(editedEntry);
    }
  });

  const addToList = (entry, name, isCustomList) => {
    let list = lists.find(list => list.name === name && list.isCustomList === isCustomList);
    if (!list) lists.push(list = { name, isCustomList, isCompletedList: false, entries: [] });
    if (!list.entries.includes(entry)) list.entries.push(entry);
  };
  const mediaType = type.toUpperCase();
  for (const mediaId in globalEdits.media) {
    const edit = mediaEditNewerThan(mediaId, modified);
    const editedEntry = editedEntries.has(+mediaId) ? editedEntries.get(+mediaId) : edit?.media?.type === mediaType && { ...unwrap(edit) };
    if (!editedEntry) continue;
    if (!editedEntry.hiddenFromStatusLists) addToList(editedEntry, convertStatusToListName(editedEntry.status, type), false);
    for (const [name, enabled] of Object.entries(editedEntry.customLists ?? {})) {
      if (enabled) addToList(editedEntry, name, true);
    }
  }

  return { ...collection, lists };
}
